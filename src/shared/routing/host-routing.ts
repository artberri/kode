import type { Header, Redirect, Rewrite } from "next/dist/lib/load-custom-routes";

// Routes kode.eus and app.kode.eus, one Next.js app on two hosts (docs/decisions/0008): every path
// on the app host is served from the internal `dashboard` segment, `/dashboard/…` anywhere else
// redirects there, and each host gets its own headers. next.config.ts imports it by relative path.

export function appHostFor(isDev: boolean): string {
	return isDev ? "app.localhost" : "app.kode.eus";
}

/**
 * The site's home page, which the logo on the app host links to: on the app host, `/` is the
 * dashboard. Under `next dev` it is localhost on the dev server's port.
 */
export function siteHomeFor(isDev: boolean, port = "3000"): string {
	return isDev ? `http://localhost:${port}/` : "https://kode.eus/";
}

interface HostRoutingOptions {
	/** The app host's name, without a port. */
	appHost: string;
	/** Where `/dashboard/…` redirects to, with its scheme and, under `next dev`, its port. */
	appOrigin: string;
	/** The site's origin, with its scheme and, under `next dev`, its port. */
	siteOrigin: string;
	/**
	 * Site pages someone may open on the app host by mistake, such as the terms a sign-up page links
	 * to: there they redirect to the site rather than answer the dashboard's 404.
	 */
	sitePages: readonly string[];
	/** The top-level files and folders of `public/`, which the app host serves as they are. */
	publicEntries: readonly string[];
	/** The Content Security Policy of the site's pages, and of the dashboard's. */
	siteContentSecurityPolicy: string;
	dashboardContentSecurityPolicy: string;
	/**
	 * The app host's pages that show Turnstile's widget, and their own policy, which allows it
	 * (docs/decisions/0026-turnstile-bot-check.md).
	 */
	botCheckPages: readonly string[];
	botCheckContentSecurityPolicy: string;
	/** The site's pages that show it, and their own policy, which is the site's with the same two sources added. */
	siteBotCheckPages: readonly string[];
	siteBotCheckContentSecurityPolicy: string;
}

interface HostRouting {
	rewrites: { beforeFiles: Rewrite[]; afterFiles: Rewrite[]; fallback: Rewrite[] };
	redirects: Redirect[];
	headers: Header[];
}

function escapeRegExp(text: string): string {
	return text.replaceAll(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);
}

const COMMON_HEADERS = [
	{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
	{
		key: "Permissions-Policy",
		value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
	},
];

// Every path on the app host but the build assets, Next.js's own dev endpoints and the files of
// public/. The rewrite runs in `beforeFiles`, which comes before public/ under `next dev`
// (docs/FOOTGUNS.md), so it must skip those itself.
function appPagesSource(publicEntries: readonly string[]): string {
	const skipped = [
		"_next",
		"__nextjs[^/]*",
		...publicEntries.map((entry) => escapeRegExp(entry)),
	].join("|");
	return `/:path((?!(?:${skipped})(?:/|$)).*)`;
}

/** Exactly these top-level pages, as a path pattern. */
function pagesSource(pages: readonly string[]): string {
	return `/:page(${pages.map((page) => escapeRegExp(page.slice(1))).join("|")})`;
}

export function hostRouting(options: HostRoutingOptions): HostRouting {
	const { appHost, appOrigin, siteOrigin, sitePages, publicEntries } = options;
	const onAppHost = { type: "host", value: escapeRegExp(appHost) } as const;
	const appPages = appPagesSource(publicEntries);

	return {
		rewrites: {
			beforeFiles: [{ source: appPages, has: [onAppHost], destination: "/dashboard/:path" }],
			afterFiles: [],
			fallback: [],
		},
		redirects: [
			{
				source: "/dashboard/:path*",
				missing: [onAppHost],
				destination: `${appOrigin}/:path*`,
				permanent: true,
			},
			...sitePages.map((page) => ({
				source: page,
				has: [onAppHost],
				destination: `${siteOrigin}${page}`,
				permanent: true,
			})),
		],
		headers: headerRules(onAppHost, appPages, options),
	};
}

type HostCondition = NonNullable<Header["has"]>[number];

/** Each host's headers: the site's, the dashboard's, and the bot check pages' own policy on each. */
function headerRules(
	onAppHost: HostCondition,
	appPages: string,
	{
		siteContentSecurityPolicy,
		dashboardContentSecurityPolicy,
		botCheckPages,
		botCheckContentSecurityPolicy,
		siteBotCheckPages,
		siteBotCheckContentSecurityPolicy,
	}: HostRoutingOptions,
): Header[] {
	return [
		{
			source: "/:path*",
			missing: [onAppHost],
			headers: [
				{ key: "Content-Security-Policy", value: siteContentSecurityPolicy },
				...COMMON_HEADERS,
			],
		},
		{
			source: appPages,
			has: [onAppHost],
			headers: [
				{ key: "Content-Security-Policy", value: dashboardContentSecurityPolicy },
				...COMMON_HEADERS,
				{ key: "Cache-Control", value: "private, no-store" },
				{ key: "X-Robots-Tag", value: "noindex" },
			],
		},
		// After the site's and the dashboard's rules: where two rules set a header, Next.js sends the later one.
		{
			source: pagesSource(botCheckPages),
			has: [onAppHost],
			headers: [{ key: "Content-Security-Policy", value: botCheckContentSecurityPolicy }],
		},
		{
			source: pagesSource(siteBotCheckPages),
			missing: [onAppHost],
			headers: [{ key: "Content-Security-Policy", value: siteBotCheckContentSecurityPolicy }],
		},
	];
}
