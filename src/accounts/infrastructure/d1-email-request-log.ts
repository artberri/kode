import { and, count, eq, gt, lte } from "drizzle-orm";
import { type DrizzleD1Database, drizzle } from "drizzle-orm/d1";

import { emailRequests } from "@/shared/db/schema";

import type { EmailRequestLog } from "../application/email-request-log";

/** The requests per address in D1's `email_requests` table, which holds the address's HMAC only. */
export class D1EmailRequestLog implements EmailRequestLog {
	readonly #db: DrizzleD1Database;

	constructor(database: D1Database) {
		this.#db = drizzle(database);
	}

	async record(addressKey: string, at: Date): Promise<void> {
		await this.#db.insert(emailRequests).values({ addressHmac: addressKey, requestedAt: at });
	}

	async countSince(addressKey: string, since: Date): Promise<number> {
		const [row] = await this.#db
			.select({ requests: count() })
			.from(emailRequests)
			.where(
				and(
					eq(emailRequests.addressHmac, addressKey),
					gt(emailRequests.requestedAt, since),
				),
			);
		return row?.requests ?? 0;
	}

	async deleteMadeBy(instant: Date): Promise<number> {
		const result = await this.#db
			.delete(emailRequests)
			.where(lte(emailRequests.requestedAt, instant));
		return result.meta.changes;
	}
}
