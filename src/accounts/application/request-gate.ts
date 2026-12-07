import type { Clock } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import type { EmailAddress } from "../domain/email-address";
import { ADDRESS_REQUEST_LIMITS, addressMayRequest } from "../domain/rate-limits";
import type { BotCheck } from "./bot-check";
import type { EmailRequestLimiter } from "./email-request-limiter";
import type { EmailRequestLog } from "./email-request-log";
import { logRateLimited, withinIpLimit } from "./ip-limit";
import type { RequestInput } from "./request";
import type { SecretHasher } from "./secret-hasher";

/** Why the gate turned a request away, which the request answers as its status. */
export type RequestRefusal = "bot-check-failed" | "rate-limited";

/**
 * What a request for an emailed code passes before anything is looked up or sent, whichever form it
 * came from: the per-IP limit, the bot check, then the per-address limit, which counts the request
 * once it is let through. A signed-in person's request skips the bot check. Each refusal is logged with why, never with the IP or the address
 * (docs/decisions/0026-turnstile-bot-check.md).
 */
export class RequestGate {
	readonly #botCheck: BotCheck;
	readonly #requestLimiter: EmailRequestLimiter;
	readonly #requestLog: EmailRequestLog;
	readonly #hasher: SecretHasher;
	readonly #clock: Clock;
	readonly #logger: Logger;

	constructor(
		botCheck: BotCheck,
		requestLimiter: EmailRequestLimiter,
		requestLog: EmailRequestLog,
		hasher: SecretHasher,
		clock: Clock,
		logger: Logger,
	) {
		this.#botCheck = botCheck;
		this.#requestLimiter = requestLimiter;
		this.#requestLog = requestLog;
		this.#hasher = hasher;
		this.#clock = clock;
		this.#logger = logger;
	}

	/** Lets a request for `address` through, answering `undefined`, or says why it was refused. */
	async admit(input: RequestInput, address: EmailAddress): Promise<RequestRefusal | undefined> {
		// Before the bot check, so a flood from one IP costs no call to Cloudflare's siteverify.
		if (!(await withinIpLimit(input.ip, this.#requestLimiter, "rate-limit-ip", this.#logger))) {
			return "rate-limited";
		}
		if (!(await this.#passesBotCheck(input))) {
			return "bot-check-failed";
		}
		// After the bot check, so no one can use up someone else's address without passing it.
		if (!(await this.#withinAddressLimit(address))) {
			logRateLimited("rate-limit-address", this.#logger);
			return "rate-limited";
		}
		return undefined;
	}

	/**
	 * Lets a signed-in person's request for a code to `address` through, answering `undefined`, or
	 * says why it was refused: the same limits per IP and per address, counted with the sign-up and
	 * sign-in forms', but no bot check, since the session it comes from stands in for one.
	 */
	async admitSignedIn(
		ip: string | undefined,
		address: EmailAddress,
	): Promise<"rate-limited" | undefined> {
		if (!(await withinIpLimit(ip, this.#requestLimiter, "rate-limit-ip", this.#logger))) {
			return "rate-limited";
		}
		if (!(await this.#withinAddressLimit(address))) {
			logRateLimited("rate-limit-address", this.#logger);
			return "rate-limited";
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

	/**
	 * Whether the address may get one more email, counting it if so. A refused request isn't
	 * counted, so trying again doesn't push the wait further. Two requests at the same instant can
	 * both pass; the per-IP limit keeps that small.
	 */
	async #withinAddressLimit(address: EmailAddress): Promise<boolean> {
		const key = await this.#hasher.hmacAddress(address);
		const now = this.#clock.now();
		const counts = await Promise.all(
			ADDRESS_REQUEST_LIMITS.map(
				async ({ windowMs }) =>
					await this.#requestLog.countSince(key, new Date(now.getTime() - windowMs)),
			),
		);
		if (!addressMayRequest(counts)) {
			return false;
		}
		await this.#requestLog.record(key, now);
		return true;
	}
}
