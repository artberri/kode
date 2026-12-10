/** What Turnstile's check found: passed, or failed with the provider's error code when it gave one. */
export type TurnstileResult =
	| { readonly passed: true }
	| { readonly passed: false; readonly code?: string };

/** Turnstile's server-side check (docs/decisions/0026-turnstile-bot-check.md). */
export const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export type Fetcher = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

/**
 * Checks a Turnstile token with Cloudflare's `siteverify`, under the widget's secret. Anything but
 * a clear yes fails, with siteverify's error code or one of its own: `http-<status>`,
 * `unexpected-response` or `unreachable`.
 */
export async function verifyTurnstileToken(
	secret: string,
	token: string,
	ip: string | undefined,
	fetcher: Fetcher = fetch,
): Promise<TurnstileResult> {
	if (token === "") {
		return { passed: false, code: "missing-input-response" };
	}
	const body = new URLSearchParams({ secret, response: token });
	if (ip !== undefined) {
		body.set("remoteip", ip);
	}
	let response: Response;
	try {
		response = await fetcher(SITEVERIFY_URL, { method: "POST", body });
	} catch {
		return { passed: false, code: "unreachable" };
	}
	if (!response.ok) {
		return { passed: false, code: `http-${String(response.status)}` };
	}
	let answer: unknown;
	try {
		answer = await response.json();
	} catch {
		return { passed: false, code: "unexpected-response" };
	}
	return answerOf(answer);
}

/** What siteverify's JSON answer says, failing anything that isn't one. */
function answerOf(answer: unknown): TurnstileResult {
	if (typeof answer !== "object" || answer === null || !("success" in answer)) {
		return { passed: false, code: "unexpected-response" };
	}
	if (answer.success === true) {
		return { passed: true };
	}
	const codes = "error-codes" in answer ? answer["error-codes"] : undefined;
	const code: unknown = Array.isArray(codes) ? codes[0] : undefined;
	return { passed: false, code: typeof code === "string" ? code : "unexpected-response" };
}
