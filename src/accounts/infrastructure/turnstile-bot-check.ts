import type { BotCheck, BotCheckResult } from "../application/bot-check";

/** Turnstile's server-side check (docs/decisions/0026-turnstile-bot-check.md). */
export const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

type Fetcher = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

/**
 * Checks a Turnstile token with Cloudflare's `siteverify`, under the widget's secret. Anything but
 * a clear yes fails, with siteverify's error code or one of its own: `http-<status>`,
 * `unexpected-response` or `unreachable`.
 */
export class TurnstileBotCheck implements BotCheck {
	readonly #secret: string;
	readonly #fetch: Fetcher;

	constructor(secret: string, fetcher: Fetcher = fetch) {
		this.#secret = secret;
		this.#fetch = fetcher;
	}

	async verify(token: string, ip?: string): Promise<BotCheckResult> {
		if (token === "") {
			return { passed: false, code: "missing-input-response" };
		}
		const body = new URLSearchParams({ secret: this.#secret, response: token });
		if (ip !== undefined) {
			body.set("remoteip", ip);
		}
		let response: Response;
		try {
			response = await this.#fetch(SITEVERIFY_URL, { method: "POST", body });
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
}

/** What siteverify's JSON answer says, failing anything that isn't one. */
function answerOf(answer: unknown): BotCheckResult {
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
