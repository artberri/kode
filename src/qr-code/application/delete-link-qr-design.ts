import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import type { LinkQrDesignRepository } from "./link-qr-design-repository";

export interface DeleteLinkQrDesignInput {
	/** The account that owned the deleted link. */
	readonly accountId: string;
	/** The deleted link's code. Never logged. */
	readonly code: string;
}

/** What deleting a link's design answers: `deleted`, or `none` when the link had no design saved. */
export type DeleteLinkQrDesignResult = { readonly status: "deleted" } | { readonly status: "none" };

/**
 * Deletes the design saved for a short link that is gone: what `short-link.deleted` runs. Safe to
 * run twice, and for a link that never had a design: the second finds nothing. It logs no part of
 * the design, which holds text a person typed.
 */
export class DeleteLinkQrDesign extends Command<DeleteLinkQrDesignInput, DeleteLinkQrDesignResult> {
	protected readonly event = "qr_code.delete_link_qr_design";
	readonly #designs: LinkQrDesignRepository;

	constructor(designs: LinkQrDesignRepository, clock: Clock, logger: Logger) {
		super(logger, clock);
		this.#designs = designs;
	}

	protected async handle({
		accountId,
		code,
	}: DeleteLinkQrDesignInput): Promise<DeleteLinkQrDesignResult> {
		const saved = await this.#designs.findByCode(accountId, code);
		if (saved === undefined) {
			return { status: "none" };
		}
		await this.#designs.deleteByCode(saved.code);
		return { status: "deleted" };
	}
}
