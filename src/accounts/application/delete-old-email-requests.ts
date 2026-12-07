import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import { ADDRESS_REQUESTS_KEPT_MS } from "../domain/rate-limits";
import type { EmailRequestLog } from "./email-request-log";

/** What the clean-up answers: how many requests it deleted, which its log line carries. */
export interface DeleteOldEmailRequestsResult {
	readonly status: "deleted";
	readonly count: number;
}

/**
 * Deletes every request made a day ago or earlier, which no per-address limit counts any more: the
 * daily job's half for the request log.
 */
export class DeleteOldEmailRequests extends Command<void, DeleteOldEmailRequestsResult> {
	protected readonly event = "accounts.delete_old_email_requests";
	readonly #requestLog: EmailRequestLog;

	constructor(requestLog: EmailRequestLog, clock: Clock, logger: Logger) {
		super(logger, clock);
		this.#requestLog = requestLog;
	}

	protected async handle(): Promise<DeleteOldEmailRequestsResult> {
		const count = await this.#requestLog.deleteMadeBy(
			new Date(this.clock.now().getTime() - ADDRESS_REQUESTS_KEPT_MS),
		);
		return { status: "deleted", count };
	}
}
