import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";

import type { ShortLinkRepository } from "../../application/short-link-repository";
import { D1ShortLinkRepository } from "../d1-short-link-repository";
import { InMemoryShortLinkRepository } from "./in-memory-short-link-repository";

// What the short-link repository's contract test runs against: the fake and the D1 repository, so
// the fake the acceptance tests use can't drift from the database.

/** A store opened for one suite. */
export interface OpenShortLinkBackend {
	/** The repository over an empty store. */
	empty(): Promise<ShortLinkRepository>;
	dispose(): Promise<void>;
}

export interface ShortLinkBackend {
	readonly name: string;
	open(): Promise<OpenShortLinkBackend>;
}

const inMemory: ShortLinkBackend = {
	name: "in memory",
	open: async () =>
		await Promise.resolve({
			empty: async () => await Promise.resolve(new InMemoryShortLinkRepository()),
			dispose: async () => {
				await Promise.resolve();
			},
		}),
};

const d1: ShortLinkBackend = {
	name: "D1",
	open: async () => {
		const local: LocalD1 = await startLocalD1();
		return {
			empty: async () => {
				// Deleting the codes deletes the links, which reference them.
				await local.binding.prepare("DELETE FROM short_link_codes").run();
				return new D1ShortLinkRepository(local.binding);
			},
			dispose: local.dispose,
		};
	},
};

/** Every store the contract test runs against. */
export const SHORT_LINK_BACKENDS: readonly ShortLinkBackend[] = [inMemory, d1];
