import type { Clock } from "@/shared/building-blocks";
import { uuidv7 } from "@/shared/db/uuidv7";

import type { EmailRequestLog } from "../application/email-request-log";
import { countEmailRequestsSince, deleteEmailRequestsMadeBy, recordEmailRequest } from "./queries";

/**
 * The requests per address in D1's `email_requests` table, which holds the address's HMAC only,
 * through the slice's Reylo queries (docs/decisions/0028-reylo-d1.md).
 */
export class D1EmailRequestLog implements EmailRequestLog {
	readonly #db: D1Database;
	readonly #clock: Clock;

	constructor(database: D1Database, clock: Clock) {
		this.#db = database;
		this.#clock = clock;
	}

	async record(addressKey: string, at: Date): Promise<void> {
		const now = this.#clock.now().getTime();
		await recordEmailRequest.run(this.#db, {
			id: uuidv7(now),
			address_hmac: addressKey,
			requested_at: at.getTime(),
			created_at: now,
			updated_at: now,
		});
	}

	async countSince(addressKey: string, since: Date): Promise<number> {
		const { requests } = await countEmailRequestsSince.run(this.#db, {
			address_hmac: addressKey,
			since: since.getTime(),
		});
		return requests;
	}

	async deleteMadeBy(instant: Date): Promise<number> {
		const deleted = await deleteEmailRequestsMadeBy.run(this.#db, {
			instant: instant.getTime(),
		});
		return deleted.length;
	}
}
