import type { Logger } from "@/shared/observability";

import type { BotCheck } from "./bot-check";
import type { EmailRequestLimiter } from "./email-request-limiter";
import { withinIpLimit } from "./ip-limit";
import type { RequestInput } from "./request";

/** Why the gate turned a request away, which the request answers as its status. */
export type RequestRefusal = "bot-check-failed" | "rate-limited";

/**
 * What a request to sign up or in passes before anything is looked up or sent, whichever form it
 * came from: the per-IP limit, then the bot check. Each refusal is logged with why, never with the
 * IP (docs/decisions/0026-turnstile-bot-check.md).
 */
export class RequestGate {
	readonly #botCheck: BotCheck;
	readonly #requestLimiter: EmailRequestLimiter;
	readonly #logger: Logger;

	constructor(botCheck: BotCheck, requestLimiter: EmailRequestLimiter, logger: Logger) {
		this.#botCheck = botCheck;
		this.#requestLimiter = requestLimiter;
		this.#logger = logger;
	}

	/** Lets a request through, answering `undefined`, or says why it was refused. */
	async admit(input: RequestInput): Promise<RequestRefusal | undefined> {
		// Before the bot check, so a flood from one IP costs no call to Cloudflare's siteverify.
		if (!(await withinIpLimit(input.ip, this.#requestLimiter, "rate-limit-ip", this.#logger))) {
			return "rate-limited";
		}
		if (!(await this.#passesBotCheck(input))) {
			return "bot-check-failed";
		}
		return undefined;
	}

	/** Whether the request passes the bot check, logging why not with the provider's error code. */
	async #passesBotCheck({ botToken, ip }: RequestInput): Promise<boolean> {
		const result = await this.#botCheck.verify(botToken, ip);
		if (!result.passed) {
			this.#logger.log({
				event: "accounts.check_bot",
				outcome: "failed",
				reason: "bot-check",
				...(result.code === undefined ? {} : { code: result.code }),
			});
		}
		return result.passed;
	}
}
