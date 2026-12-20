import { Query } from "@/shared/building-blocks";

import type { QrDesign } from "../domain/qr-design";
import type { LinkQrDesignRepository } from "./link-qr-design-repository";

export interface GetLinkQrDesignInput {
	readonly accountId: string;
	readonly code: string;
}

/**
 * `saved` with the design in the current version, `none` when nothing was saved, `unreadable` when
 * what is stored can't be read as a design: the caller shows the default one and the row stays
 * until the person saves.
 */
export type GetLinkQrDesignResult =
	| { readonly status: "saved"; readonly design: QrDesign; readonly savedAt: Date }
	| { readonly status: "none" }
	| { readonly status: "unreadable" };

/** The design saved for one of the account's short links. */
export class GetLinkQrDesign extends Query<GetLinkQrDesignInput, GetLinkQrDesignResult> {
	readonly #designs: LinkQrDesignRepository;

	constructor(designs: LinkQrDesignRepository) {
		super();
		this.#designs = designs;
	}

	protected async handle({
		accountId,
		code,
	}: GetLinkQrDesignInput): Promise<GetLinkQrDesignResult> {
		const saved = await this.#designs.findByCode(accountId, code);
		if (saved === undefined) {
			return { status: "none" };
		}
		return saved.design === undefined
			? { status: "unreadable" }
			: { status: "saved", design: saved.design, savedAt: saved.updatedAt };
	}
}
