import type { Logger } from "@/shared/observability";

import type { BotCheck } from "./bot-check";

/** What someone sent through the sign-up or sign-in form. */
export interface RequestInput {
	/** The address as it was typed. */
	readonly email: string;
	/** The token the form's bot challenge gave the browser, empty when it posted none. */
	readonly botToken: string;
	/** The IP the request came from, when the platform says (`CF-Connecting-IP`). Never logged. */
	readonly ip?: string;
}

/**
 * Whether a request to sign up or in passes the bot check. A failure is logged with why, and the
 * provider's error code, never the IP (docs/decisions/0026-turnstile-bot-check.md).
 */
export async function passesBotCheck(
	{ botToken, ip }: RequestInput,
	botCheck: BotCheck,
	logger: Logger,
): Promise<boolean> {
	const result = await botCheck.verify(botToken, ip);
	if (!result.passed) {
		logger.log({
			event: "accounts.check_bot",
			outcome: "failed",
			reason: "bot-check",
			...(result.code === undefined ? {} : { code: result.code }),
		});
	}
	return result.passed;
}
