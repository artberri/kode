import type { Clock } from "@/shared/building-blocks";
import { uuidv7 } from "@/shared/db/uuidv7";

import type { ShortLinkCreationLog } from "../application/short-link-creation-log";
import {
	countShortLinkCreationsSince,
	deleteShortLinkCreationsByAccount,
	deleteShortLinkCreationsOlderThan,
	recordShortLinkCreation,
} from "./queries";

/**
 * The links each account created in D1's `short_link_creations` table, through the slice's Reylo
 * queries (docs/decisions/0028-reylo-d1.md). A row has no code and no foreign key, so it outlives
 * its link.
 */
export class D1ShortLinkCreationLog implements ShortLinkCreationLog {
	readonly #db: D1Database;
	readonly #clock: Clock;

	constructor(database: D1Database, clock: Clock) {
		this.#db = database;
		this.#clock = clock;
	}

	async record(accountId: string, at: Date): Promise<void> {
		const now = this.#clock.now().getTime();
		await recordShortLinkCreation.run(this.#db, {
			id: uuidv7(now),
			account_id: accountId,
			created_at: at.getTime(),
			updated_at: now,
		});
	}

	async countSince(accountId: string, since: Date): Promise<number> {
		const { creations } = await countShortLinkCreationsSince.run(this.#db, {
			account_id: accountId,
			since: since.getTime(),
		});
		return creations;
	}

	async deleteOlderThan(instant: Date): Promise<number> {
		const deleted = await deleteShortLinkCreationsOlderThan.run(this.#db, {
			before: instant.getTime(),
		});
		return deleted.length;
	}

	async deleteByAccount(accountId: string): Promise<void> {
		await deleteShortLinkCreationsByAccount.run(this.#db, { account_id: accountId });
	}
}
