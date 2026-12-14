import { Query } from "@/shared/building-blocks";

import { drawShortLinkCode } from "../domain/short-link-code";
import type { RandomSource } from "./random-source";

/** A code the full form proposes in its code field, which the person may keep or change. */
export interface ProposeShortLinkCodeResult {
	readonly code: string;
}

/**
 * A random code for the full form to propose. Nothing holds it: `CreateShortLink` draws another
 * if it is taken by the time the form posts it unchanged.
 */
export class ProposeShortLinkCode extends Query<void, ProposeShortLinkCodeResult> {
	readonly #random: RandomSource;

	constructor(random: RandomSource) {
		super();
		this.#random = random;
	}

	protected handle(): Promise<ProposeShortLinkCodeResult> {
		return Promise.resolve({ code: drawShortLinkCode(() => this.#random.uint32()) });
	}
}
