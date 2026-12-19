import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import { CREATIONS_KEPT_MS } from "../domain/limits";
import type { ShortLinkCreationLog } from "./short-link-creation-log";

/** What the clean-up answers: how many creations it deleted, which its log line carries. */
export interface DeleteOldShortLinkCreationsResult {
	readonly status: "deleted";
	readonly count: number;
}

/**
 * Deletes every creation made 24 hours ago or earlier, which no daily limit counts any more: the
 * daily job's half for the creation log.
 */
export class DeleteOldShortLinkCreations extends Command<void, DeleteOldShortLinkCreationsResult> {
	protected readonly event = "short_links.delete_old_short_link_creations";
	readonly #creations: ShortLinkCreationLog;

	constructor(creations: ShortLinkCreationLog, clock: Clock, logger: Logger) {
		super(logger, clock);
		this.#creations = creations;
	}

	protected async handle(): Promise<DeleteOldShortLinkCreationsResult> {
		const count = await this.#creations.deleteOlderThan(
			new Date(this.clock.now().getTime() - CREATIONS_KEPT_MS),
		);
		return { status: "deleted", count };
	}
}
