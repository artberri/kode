import { type Clock, Command } from "@/shared/building-blocks";
import { uuidv7 } from "@/shared/db/uuidv7";
import type { Logger } from "@/shared/observability";

import { LinkQrDesign } from "../domain/link-qr-design";
import { parseQrDesign } from "../domain/parse-qr-design";
import type { LinkQrDesignRepository } from "./link-qr-design-repository";

export interface SaveLinkQrDesignInput {
	/** The signed-in account. The caller has checked it owns the link. */
	readonly accountId: string;
	/** The short link's code. */
	readonly code: string;
	/** The design as it came from the browser: checked here, never trusted. */
	readonly design: unknown;
}

export type SaveLinkQrDesignResult =
	| { readonly status: "saved" }
	| { readonly status: "invalid" }
	| { readonly status: "not-found" };

/**
 * Saves the design of a short link, replacing the one saved before. The design is checked first.
 * It answers `not-found` when the code's design belongs to another account, and stores nothing.
 * Its log line holds the outcome only: frame text is text a person typed.
 */
export class SaveLinkQrDesign extends Command<SaveLinkQrDesignInput, SaveLinkQrDesignResult> {
	protected readonly event = "qr_code.save_link_qr_design";
	readonly #designs: LinkQrDesignRepository;

	constructor(designs: LinkQrDesignRepository, clock: Clock, logger: Logger) {
		super(logger, clock);
		this.#designs = designs;
	}

	protected async handle({
		accountId,
		code,
		design,
	}: SaveLinkQrDesignInput): Promise<SaveLinkQrDesignResult> {
		const parsed = parseQrDesign(design);
		if (parsed.status === "invalid") {
			return { status: "invalid" };
		}
		const now = this.clock.now();
		// Twice: two first saves at once make one of them conflict, and the retry finds the other's.
		for (let attempt = 0; attempt < 2; attempt += 1) {
			// oxlint-disable-next-line no-await-in-loop -- the retry reads what the first attempt lost to
			const existing = await this.#designs.findByCode(accountId, code);
			const next =
				existing?.redesign(parsed.design, now) ??
				LinkQrDesign.create({
					id: uuidv7(now.getTime()),
					accountId,
					code,
					design: parsed.design,
					now,
				});
			// oxlint-disable-next-line no-await-in-loop -- see above
			const saved = await this.#designs.save(next);
			if (saved.status === "saved") {
				return { status: "saved" };
			}
		}
		return { status: "not-found" };
	}
}
