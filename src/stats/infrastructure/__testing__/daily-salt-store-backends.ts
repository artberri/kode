import { fileURLToPath } from "node:url";

import { getPlatformProxy } from "wrangler";

import type { DailySaltStore } from "../../application/daily-salt-store";
import type { UtcDay } from "../../domain/daily-salt";
import { KvDailySaltStore } from "../kv-daily-salt-store";
import { InMemoryDailySaltStore } from "./in-memory-daily-salt-store";

// What DailySaltStore's contract test runs against: the fake and the KV adapter on a local KV
// namespace, so the fake the acceptance tests use can't drift from KV.

export interface OpenDailySaltBackend {
	readonly store: DailySaltStore;
	/** When the day's salt expires, as Unix seconds, or none when there is no such salt. */
	expirationOf(day: UtcDay): Promise<number | undefined>;
	dispose(): Promise<void>;
}

export interface DailySaltBackend {
	readonly name: string;
	open(): Promise<OpenDailySaltBackend>;
}

const inMemory: DailySaltBackend = {
	name: "in memory",
	open: async () => {
		const store = new InMemoryDailySaltStore();
		return await Promise.resolve({
			store,
			expirationOf: async (day: UtcDay) =>
				await Promise.resolve(store.salts.get(day)?.expiration),
			dispose: async () => {
				await Promise.resolve();
			},
		});
	},
};

const kv: DailySaltBackend = {
	name: "KV",
	open: async () => {
		const proxy = await getPlatformProxy<Pick<CloudflareEnv, "LINKS">>({
			configPath: fileURLToPath(new URL("../../../../wrangler.jsonc", import.meta.url)),
			persist: false,
		});
		const { LINKS } = proxy.env;
		return {
			store: new KvDailySaltStore(LINKS),
			expirationOf: async (day: UtcDay) => {
				const { keys } = await LINKS.list({ prefix: `stats-salt:${day}` });
				return keys.find((key) => key.name === `stats-salt:${day}`)?.expiration;
			},
			dispose: proxy.dispose,
		};
	},
};

/** Every store the contract test runs against. */
export const DAILY_SALT_BACKENDS: readonly DailySaltBackend[] = [inMemory, kv];
