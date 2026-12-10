import type { RandomSource } from "../../application/random-source";
import { SHORT_LINK_CODE_ALPHABET } from "../../domain/short-link-code";

/**
 * Random numbers a test scripts as the codes they draw. Past the script, it counts up, so codes
 * nobody scripted are still distinct.
 */
export class ScriptedRandomSource implements RandomSource {
	readonly #script: number[] = [];
	#next = 0;

	/** Makes the next draws give these codes, in order: each must use only the codes' alphabet. */
	willDraw(...codes: readonly string[]): void {
		for (const character of codes.join("")) {
			const index = SHORT_LINK_CODE_ALPHABET.indexOf(character);
			if (index === -1) {
				throw new Error(`${character} is not in the codes' alphabet`);
			}
			this.#script.push(index);
		}
	}

	uint32(): number {
		const scripted = this.#script.shift();
		if (scripted !== undefined) {
			return scripted;
		}
		this.#next += 1;
		return this.#next;
	}
}
