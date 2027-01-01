import type { DailySaltStore } from "../application/daily-salt-store";
import { type DailySalt, newSaltValue, saltExpiration, type UtcDay } from "../domain/daily-salt";

/** KV refuses an expiration less than a minute away. */
const KV_MIN_TTL_SECONDS = 60;

/**
 * The daily salts in the `LINKS` KV namespace, under `stats-salt:<day>`, each with an absolute
 * expiration at the end of its UTC day. A short link code never holds a colon, so the keys can't
 * collide with the redirect entries.
 */
export class KvDailySaltStore implements DailySaltStore {
	readonly #kv: KVNamespace;

	constructor(namespace: KVNamespace) {
		this.#kv = namespace;
	}

	async find(day: UtcDay): Promise<DailySalt | undefined> {
		const value = await this.#kv.get(keyOf(day));
		return value === null ? undefined : { day, value };
	}

	async ensure(day: UtcDay): Promise<"created" | "existing"> {
		// KV has no conditional write, so two runs at once could both write: the later one wins, and
		// a visit that hashed with the earlier one is counted twice that day at most.
		if ((await this.#kv.get(keyOf(day))) !== null) {
			return "existing";
		}
		const expiration = Math.max(
			saltExpiration(day),
			Math.ceil(Date.now() / 1000) + KV_MIN_TTL_SECONDS,
		);
		await this.#kv.put(keyOf(day), newSaltValue(), { expiration });
		return "created";
	}
}

function keyOf(day: UtcDay): string {
	return `stats-salt:${day}`;
}
