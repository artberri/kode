import { Query } from "@/shared/building-blocks";

import type { LinkQrDesignRepository } from "./link-qr-design-repository";

/** Each account that holds a saved design, once, in no particular order. */
export interface ListQrDesignOwnersResult {
	readonly status: "listed";
	readonly accountIds: readonly string[];
}

/** The accounts that hold saved designs: what the nightly reconciliation checks still exist. */
export class ListQrDesignOwners extends Query<void, ListQrDesignOwnersResult> {
	readonly #designs: LinkQrDesignRepository;

	constructor(designs: LinkQrDesignRepository) {
		super();
		this.#designs = designs;
	}

	protected async handle(): Promise<ListQrDesignOwnersResult> {
		return { status: "listed", accountIds: await this.#designs.ownerIds() };
	}
}
