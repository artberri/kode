import { Query } from "@/shared/building-blocks";

import type { QrDesign } from "../domain/qr-design";
import type { LinkQrDesignRepository } from "./link-qr-design-repository";

export interface ListLinkQrDesignsInput {
	readonly accountId: string;
}

/** The account's saved designs that can be read, by the code of the link each belongs to. */
export interface ListLinkQrDesignsResult {
	readonly designs: readonly { readonly code: string; readonly design: QrDesign }[];
}

/**
 * Every readable design the account saved, for the pages that draw many thumbnails at once. A
 * link without one is drawn in the default design, and so is one whose design can't be read.
 */
export class ListLinkQrDesigns extends Query<ListLinkQrDesignsInput, ListLinkQrDesignsResult> {
	readonly #designs: LinkQrDesignRepository;

	constructor(designs: LinkQrDesignRepository) {
		super();
		this.#designs = designs;
	}

	protected async handle({
		accountId,
	}: ListLinkQrDesignsInput): Promise<ListLinkQrDesignsResult> {
		const saved = await this.#designs.listByAccount(accountId);
		return {
			designs: saved.flatMap(({ code, design }) =>
				design === undefined ? [] : [{ code, design }],
			),
		};
	}
}
