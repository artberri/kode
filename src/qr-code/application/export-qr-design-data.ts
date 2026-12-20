import { Query } from "@/shared/building-blocks";

import type { QrDesign } from "../domain/qr-design";
import type { LinkQrDesignRepository } from "./link-qr-design-repository";

/** A saved design as its owner's data export shows it. */
export interface ExportedQrDesign {
	/** The code of the short link it belongs to. */
	readonly code: string;
	/** What was saved; `null` when it can't be read as a design any more. */
	readonly design: QrDesign | null;
	/** When it was last saved. */
	readonly savedAt: Date;
}

/** The qr-code slice's part of a person's data export (GDPR Art. 15 and 20). */
export interface QrDesignData {
	readonly qrDesigns: readonly ExportedQrDesign[];
}

/** Gathers every saved design of one account, newest first, for its data export. */
export class ExportQrDesignData extends Query<string, QrDesignData> {
	readonly #designs: LinkQrDesignRepository;

	constructor(designs: LinkQrDesignRepository) {
		super();
		this.#designs = designs;
	}

	protected async handle(accountId: string): Promise<QrDesignData> {
		const designs = await this.#designs.listByAccount(accountId);
		return {
			qrDesigns: designs.map((saved) => ({
				code: saved.code,
				design: saved.design ?? null,
				savedAt: saved.updatedAt,
			})),
		};
	}
}
