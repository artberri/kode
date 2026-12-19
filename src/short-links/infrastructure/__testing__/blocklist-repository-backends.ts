import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";

import type { BlocklistRepository } from "../../application/blocklist-repository";
import { D1BlocklistRepository } from "../d1-blocklist-repository";
import { InMemoryBlocklistRepository } from "./in-memory-blocklist-repository";

// What the blocklist repository's contract test runs against: the fake and the D1 repository.

/** A store opened for one suite. */
export interface OpenBlocklistBackend {
	/** A repository over an empty store. */
	empty(): Promise<BlocklistRepository>;
	dispose(): Promise<void>;
}

export interface BlocklistBackend {
	readonly name: string;
	open(): Promise<OpenBlocklistBackend>;
}

const inMemory: BlocklistBackend = {
	name: "in memory",
	open: async () =>
		await Promise.resolve({
			empty: async () => await Promise.resolve(new InMemoryBlocklistRepository()),
			dispose: async () => {
				await Promise.resolve();
			},
		}),
};

const d1: BlocklistBackend = {
	name: "D1",
	open: async () => {
		const local: LocalD1 = await startLocalD1();
		return {
			empty: async () => {
				await local.binding.prepare("DELETE FROM blocklist_entries").run();
				await local.binding.prepare("DELETE FROM blocklist_imports").run();
				return new D1BlocklistRepository(local.binding);
			},
			dispose: local.dispose,
		};
	},
};

/** Every store the contract test runs against. */
export const BLOCKLIST_BACKENDS: readonly BlocklistBackend[] = [inMemory, d1];
