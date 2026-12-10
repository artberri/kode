import {
	type Fetcher,
	SITEVERIFY_URL,
	verifyTurnstileToken,
} from "@/shared/bot-check/verify-turnstile-token";

import type { BotCheck, BotCheckResult } from "../application/bot-check";

export { SITEVERIFY_URL };

/** Turnstile's server-side check (docs/decisions/0026-turnstile-bot-check.md), under the widget's secret. */
export class TurnstileBotCheck implements BotCheck {
	readonly #secret: string;
	readonly #fetch: Fetcher;

	constructor(secret: string, fetcher: Fetcher = fetch) {
		this.#secret = secret;
		this.#fetch = fetcher;
	}

	async verify(token: string, ip?: string): Promise<BotCheckResult> {
		return await verifyTurnstileToken(this.#secret, token, ip, this.#fetch);
	}
}
