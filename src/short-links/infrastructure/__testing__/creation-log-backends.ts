import { SystemClock } from "@/shared/building-blocks/infrastructure/system-clock";
import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";

import type { ShortLinkCreationLog } from "../../application/short-link-creation-log";
import { D1ShortLinkCreationLog } from "../d1-short-link-creation-log";
import { InMemoryShortLinkCreationLog } from "./in-memory-short-link-creation-log";

// What the creation log's contract test runs against: the fake and the D1 adapter, so the fake the
// acceptance tests use can't drift from the database.

/** A store opened for one suite. */
export interface OpenCreationLogBackend {
	/** The log over an empty store. */
	empty(): Promise<ShortLinkCreationLog>;
	dispose(): Promise<void>;
}

export interface CreationLogBackend {
	readonly name: string;
	open(): Promise<OpenCreationLogBackend>;
}

const inMemory: CreationLogBackend = {
	name: "in memory",
	open: async () =>
		await Promise.resolve({
			empty: async () => await Promise.resolve(new InMemoryShortLinkCreationLog()),
			dispose: async () => {
				await Promise.resolve();
			},
		}),
};

const d1: CreationLogBackend = {
	name: "D1",
	open: async () => {
		const local: LocalD1 = await startLocalD1();
		return {
			empty: async () => {
				await local.binding.prepare("DELETE FROM short_link_creations").run();
				return new D1ShortLinkCreationLog(local.binding, new SystemClock());
			},
			dispose: local.dispose,
		};
	},
};

/** Every store the contract test runs against. */
export const CREATION_LOG_BACKENDS: readonly CreationLogBackend[] = [inMemory, d1];
