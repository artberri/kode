import { SystemClock } from "@/shared/building-blocks/infrastructure/system-clock";
import { m } from "@/shared/i18n/paraglide/messages";
import { ConsoleLogger } from "@/shared/observability/infrastructure/console-logger";
import {
	ResolveRedirect,
	type ResolveRedirectResult,
} from "@/short-links/application/resolve-redirect";
import { KvRedirectDirectory } from "@/short-links/infrastructure/kv-redirect-directory";
import {
	BLOCKED_LINK_CODE_PARAM,
	BLOCKED_LINK_PAGE,
	PAUSED_LINK_CODE_PARAM,
	PAUSED_LINK_PAGE,
} from "@/short-links/infrastructure/web/paths";
import { RecordHit } from "@/stats/application/record-hit";
import { AnalyticsEngineHitRecorder } from "@/stats/infrastructure/analytics-engine-hit-recorder";
import { KvDailySaltStore } from "@/stats/infrastructure/kv-daily-salt-store";

// The redirect Worker's entry (docs/decisions/0006-redirect-worker.md), on kode.eus/k/* and /q/*.
// It reads only KV, so redirects keep working when the app or D1 are down, and it builds
// ResolveRedirect and RecordHit by hand rather than through a container, which would cost CPU on
// every visit. A hit is recorded after the answer is sent, and never changes it.

/** The site, where the paused-link and blocked-link pages and the 404 page's link lead. */
const SITE_ORIGIN = "https://kode.eus";

/** The methods a short link answers; any other gets 405. */
const ALLOWED_METHODS = "GET, HEAD";

/** Every answer is about one link at one moment: never cached, never indexed. */
const COMMON_HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

/** The 404 page's style, inline: the page loads nothing. */
const NOT_FOUND_STYLE = `body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:32px 16px;box-sizing:border-box;background:#fbf5ff;color:#2a1740;font:17px/1.6 system-ui,sans-serif;text-align:center}
main{max-width:520px;padding:40px 32px;background:#fff;border:2.5px solid #2a1740;border-radius:28px}
h1{margin:0 0 12px;font-size:28px;line-height:1.25}
p{margin:0 0 24px;color:#5b4a70}
a{display:inline-block;padding:12px 22px;border:2.5px solid #2a1740;border-radius:999px;color:#2a1740;font-weight:700;text-decoration:none}
a:focus-visible{outline:3px solid #6b3fa8;outline-offset:2px}
`;

/**
 * The 404 page's policy allows nothing but its own style, by its SHA-256, so no `'unsafe-inline'`
 * (docs/SECURITY_HEADERS.md). A change to the style changes the hash: the Worker's test checks it.
 */
const NOT_FOUND_POLICY =
	"default-src 'none'; style-src 'sha256-7crVRH/6XWXWBe5HG+1ivCHHIkISXA093AIWjNYjZr8='; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/** Text from the messages, made safe to put in HTML. */
function escapeHtml(text: string): string {
	return text
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;");
}

/** A small page in the site's colours and the system's fonts, with nothing to fetch. */
function notFoundPage(): string {
	return `<!doctype html>
<html lang="eu">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(m.redirect_not_found_title())} · KODE</title>
<style>${NOT_FOUND_STYLE}</style>
</head>
<body>
<main>
<h1>${escapeHtml(m.redirect_not_found_heading())}</h1>
<p>${escapeHtml(m.redirect_not_found_lead())}</p>
<a href="${SITE_ORIGIN}/">${escapeHtml(m.redirect_not_found_home())}</a>
</main>
</body>
</html>
`;
}

function redirectTo(location: string): Response {
	return new Response(null, { status: 302, headers: { ...COMMON_HEADERS, Location: location } });
}

/** The response a resolved short link gets; a HEAD gets the same with no body. */
function responseFor(result: ResolveRedirectResult, method: string): Response {
	if (result.status === "redirect") {
		return redirectTo(result.location);
	}
	if (result.status === "paused" || result.status === "blocked") {
		const [path, param] =
			result.status === "paused"
				? [PAUSED_LINK_PAGE, PAUSED_LINK_CODE_PARAM]
				: [BLOCKED_LINK_PAGE, BLOCKED_LINK_CODE_PARAM];
		const page = new URL(path, SITE_ORIGIN);
		page.searchParams.set(param, result.code);
		return redirectTo(page.href);
	}
	return new Response(method === "HEAD" ? null : notFoundPage(), {
		status: 404,
		headers: {
			...COMMON_HEADERS,
			"Content-Type": "text/html; charset=utf-8",
			"Content-Security-Policy": NOT_FOUND_POLICY,
		},
	});
}

/** What the Worker needs to record a visit without making anyone wait for it. */
export interface HitRecording {
	readonly recordHit: RecordHit;
	/** Keeps the Worker running until the promise settles, after the answer is sent. */
	readonly waitUntil: (promise: Promise<unknown>) => void;
}

/** A browser fetching a page before anyone asks for it: no visit has happened. */
function isPrefetch(headers: Headers): boolean {
	return (
		/prefetch|prerender/iu.test(headers.get("Sec-Purpose") ?? "") ||
		/prefetch|prerender/iu.test(headers.get("Purpose") ?? "")
	);
}

/** Records the visit in the background: a failure or a slow write never reaches the visitor. */
function recordVisit(
	request: Request,
	pathname: string,
	shortLinkId: string,
	{ recordHit, waitUntil }: HitRecording,
): void {
	const { cf } = request;
	const country: unknown = cf?.country;
	const regionCode: unknown = cf?.regionCode;
	waitUntil(
		recordHit
			.execute({
				kind: pathname.toLowerCase().startsWith("/q/") ? "qr" : "click",
				shortLinkId,
				url: request.url,
				ipAddress: request.headers.get("CF-Connecting-IP"),
				userAgent: request.headers.get("User-Agent"),
				acceptLanguage: request.headers.get("Accept-Language"),
				referer: request.headers.get("Referer"),
				country: typeof country === "string" ? country : undefined,
				regionCode: typeof regionCode === "string" ? regionCode : undefined,
			})
			// The command has already logged the failure; the redirect answered long ago.
			.catch(() => null),
	);
}

/**
 * The Worker's answer to a request, resolved by `resolveRedirect`. A GET that redirects is
 * recorded as a hit; the query string is read only for the visit's `utm_*`, and the redirect
 * ignores it.
 */
export async function respond(
	request: Request,
	resolveRedirect: ResolveRedirect,
	recording: HitRecording,
): Promise<Response> {
	if (request.method !== "GET" && request.method !== "HEAD") {
		return new Response(null, { status: 405, headers: { Allow: ALLOWED_METHODS } });
	}
	const { pathname } = new URL(request.url);
	const result = await resolveRedirect.execute({ path: pathname });
	if (result.status === "redirect" && request.method === "GET" && !isPrefetch(request.headers)) {
		try {
			recordVisit(request, pathname, result.shortLinkId, recording);
		} catch {
			// Recording is never worth a failed redirect.
		}
	}
	return responseFor(result, request.method);
}

export default {
	async fetch(request, env, ctx) {
		return await respond(request, new ResolveRedirect(new KvRedirectDirectory(env.LINKS)), {
			recordHit: new RecordHit(
				new AnalyticsEngineHitRecorder(env.HITS),
				new KvDailySaltStore(env.LINKS),
				new SystemClock(),
				new ConsoleLogger(),
			),
			waitUntil: (promise) => {
				ctx.waitUntil(promise);
			},
		});
	},
} satisfies ExportedHandler<RedirectEnv>;
