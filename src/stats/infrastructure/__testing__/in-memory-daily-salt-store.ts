import type { DailySaltStore } from "../../application/daily-salt-store";
import { type DailySalt, newSaltValue, saltExpiration, type UtcDay } from "../../domain/daily-salt";

/** A salt store that keeps the salts, with the expiry each was given. */
export class InMemoryDailySaltStore implements DailySaltStore {
	readonly salts = new Map<UtcDay, DailySalt & { readonly expiration: number }>();
	failWith: Error | undefined;

	async find(day: UtcDay): Promise<DailySalt | undefined> {
		if (this.failWith !== undefined) {
			throw this.failWith;
		}
		return await Promise.resolve(this.salts.get(day));
	}

	async ensure(day: UtcDay): Promise<"created" | "existing"> {
		if (this.salts.has(day)) {
			return await Promise.resolve("existing");
		}
		this.salts.set(day, { day, value: newSaltValue(), expiration: saltExpiration(day) });
		return await Promise.resolve("created");
	}
}
