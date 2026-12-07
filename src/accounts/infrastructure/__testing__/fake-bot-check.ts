import type { BotCheck, BotCheckResult } from "../../application/bot-check";

/** The one token the fake accepts, as a form that passed the challenge posts it. */
export const PASSING_BOT_TOKEN = "passing-bot-token";

/**
 * A bot check that passes `PASSING_BOT_TOKEN` and fails any other token, as Turnstile fails a
 * missing or invalid one. It keeps every check it was asked for.
 */
export class FakeBotCheck implements BotCheck {
	readonly checked: { readonly token: string; readonly ip: string | undefined }[] = [];

	async verify(token: string, ip?: string): Promise<BotCheckResult> {
		this.checked.push({ token, ip });
		if (token === PASSING_BOT_TOKEN) {
			return await Promise.resolve({ passed: true });
		}
		return await Promise.resolve({
			passed: false,
			code: token === "" ? "missing-input-response" : "invalid-input-response",
		});
	}
}
