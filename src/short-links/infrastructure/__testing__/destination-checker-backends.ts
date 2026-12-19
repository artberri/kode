import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";

import type { DestinationChecker } from "../../application/destination-checker";
import { D1DestinationChecker } from "../d1-destination-checker";
import { InMemoryDestinationChecker } from "./in-memory-destination-checker";

// What the destination checker's contract test runs against: the fake and the D1 checker.

/** A checker over a blocklist that holds the given entries, opened for one test. */
export interface ListedChecker {
	readonly checker: DestinationChecker;
}

/** What a test lists: domains, and URLs as a host and a path. */
export interface Listing {
	readonly domains?: readonly string[];
	readonly urls?: readonly (readonly [host: string, path: string])[];
}

/** A store opened for one suite. */
export interface OpenDestinationBackend {
	/** A checker over a blocklist holding only what is listed. */
	listing(listing: Listing): Promise<DestinationChecker>;
	dispose(): Promise<void>;
}

export interface DestinationBackend {
	readonly name: string;
	open(): Promise<OpenDestinationBackend>;
}

const inMemory: DestinationBackend = {
	name: "in memory",
	open: async () =>
		await Promise.resolve({
			listing: async ({ domains = [], urls = [] }) => {
				const checker = new InMemoryDestinationChecker();
				for (const host of domains) {
					checker.listDomain(host);
				}
				for (const [host, path] of urls) {
					checker.listUrl(host, path);
				}
				return await Promise.resolve(checker);
			},
			dispose: async () => {
				await Promise.resolve();
			},
		}),
};

const d1: DestinationBackend = {
	name: "D1",
	open: async () => {
		const local: LocalD1 = await startLocalD1();
		const insert = local.binding.prepare(
			"INSERT INTO blocklist_entries (feed, kind, host, value) VALUES ('cert-pl', ?, ?, ?)",
		);
		return {
			listing: async ({ domains = [], urls = [] }) => {
				await local.binding.prepare("DELETE FROM blocklist_entries").run();
				const rows = [
					...domains.map((host) => insert.bind("domain", host, host)),
					...urls.map(([host, path]) => insert.bind("url", host, `${host}${path}`)),
				];
				if (rows.length > 0) {
					await local.binding.batch(rows);
				}
				return new D1DestinationChecker(local.binding);
			},
			dispose: local.dispose,
		};
	},
};

/** Every store the contract test runs against. */
export const DESTINATION_BACKENDS: readonly DestinationBackend[] = [inMemory, d1];
