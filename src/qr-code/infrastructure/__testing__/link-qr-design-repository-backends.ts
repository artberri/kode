import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";

import type { LinkQrDesignRepository } from "../../application/link-qr-design-repository";
import { D1LinkQrDesignRepository } from "../d1-link-qr-design-repository";
import { InMemoryLinkQrDesignRepository } from "./in-memory-link-qr-design-repository";

// What the saved-design repository's contract test runs against: the fake and the D1 repository, so
// the fake the acceptance tests use can't drift from the database.

/** A store opened for one suite. */
export interface OpenLinkQrDesignBackend {
	/** The repository over an empty store. */
	empty(): Promise<LinkQrDesignRepository>;
	dispose(): Promise<void>;
}

export interface LinkQrDesignBackend {
	readonly name: string;
	open(): Promise<OpenLinkQrDesignBackend>;
}

const inMemory: LinkQrDesignBackend = {
	name: "in memory",
	open: async () =>
		await Promise.resolve({
			empty: async () => await Promise.resolve(new InMemoryLinkQrDesignRepository()),
			dispose: async () => {
				await Promise.resolve();
			},
		}),
};

const d1: LinkQrDesignBackend = {
	name: "D1",
	open: async () => {
		const local: LocalD1 = await startLocalD1();
		return {
			empty: async () => {
				await local.binding.prepare("DELETE FROM qr_designs").run();
				return new D1LinkQrDesignRepository(local.binding);
			},
			dispose: local.dispose,
		};
	},
};

/** Every store the contract test runs against. */
export const LINK_QR_DESIGN_BACKENDS: readonly LinkQrDesignBackend[] = [inMemory, d1];
