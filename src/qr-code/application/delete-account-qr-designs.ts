import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import type { LinkQrDesignRepository } from "./link-qr-design-repository";

/** How many designs it deleted. */
export interface DeleteAccountQrDesignsResult {
	readonly status: "deleted";
	readonly count: number;
}

/**
 * Deletes every saved QR design of an account that is gone: what `account.deleted` and the nightly
 * reconciliation run. Safe to run twice: the second finds nothing.
 */
export class DeleteAccountQrDesigns extends Command<string, DeleteAccountQrDesignsResult> {
	protected readonly event = "qr_code.delete_account_qr_designs";
	readonly #designs: LinkQrDesignRepository;

	constructor(designs: LinkQrDesignRepository, clock: Clock, logger: Logger) {
		super(logger, clock);
		this.#designs = designs;
	}

	protected async handle(accountId: string): Promise<DeleteAccountQrDesignsResult> {
		const designs = await this.#designs.listByAccount(accountId);
		await this.#designs.deleteByAccount(accountId);
		return { status: "deleted", count: designs.length };
	}
}
