import type { ShortLinkCreationLog } from "../../application/short-link-creation-log";

/** One creation as the log keeps it. */
export interface LoggedCreation {
	readonly accountId: string;
	readonly createdAt: Date;
}

/** The creations per account kept in memory, for tests. */
export class InMemoryShortLinkCreationLog implements ShortLinkCreationLog {
	#creations: LoggedCreation[] = [];
	#failNext = false;

	/** Makes the next `record` throw, as D1 does when it is unavailable. */
	failNextRecord(): void {
		this.#failNext = true;
	}

	/** Every creation kept, oldest first. */
	get all(): readonly LoggedCreation[] {
		return this.#creations;
	}

	async record(accountId: string, at: Date): Promise<void> {
		if (this.#failNext) {
			this.#failNext = false;
			throw new Error("The creation log is unavailable");
		}
		this.#creations = [...this.#creations, { accountId, createdAt: at }];
		await Promise.resolve();
	}

	async countSince(accountId: string, since: Date): Promise<number> {
		return await Promise.resolve(
			this.#creations.filter(
				(creation) =>
					creation.accountId === accountId &&
					creation.createdAt.getTime() > since.getTime(),
			).length,
		);
	}

	async deleteOlderThan(instant: Date): Promise<number> {
		const kept = this.#creations.filter(
			(creation) => creation.createdAt.getTime() > instant.getTime(),
		);
		const deleted = this.#creations.length - kept.length;
		this.#creations = kept;
		return await Promise.resolve(deleted);
	}

	async deleteByAccount(accountId: string): Promise<void> {
		this.#creations = this.#creations.filter((creation) => creation.accountId !== accountId);
		await Promise.resolve();
	}
}
