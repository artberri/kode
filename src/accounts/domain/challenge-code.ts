const CODES = 1_000_000;

/** The last value below 2³² that ends a full run of a million: past it, some codes would come up more often. */
const LIMIT = 2 ** 32 - (2 ** 32 % CODES);

/** A code as typed, with the spaces and dashes people put in to read it more easily taken out. */
export function normalizeChallengeCode(typed: string): string {
	return typed.replaceAll(/[\s-]/gu, "");
}

/**
 * A 6-digit code, zero-padded, from a source of random 32-bit unsigned integers. A value past the
 * last full million is drawn again rather than folded in, so every code is equally likely.
 */
export function drawChallengeCode(randomUint32: () => number): string {
	let value = randomUint32();
	while (value >= LIMIT) {
		value = randomUint32();
	}
	return String(value % CODES).padStart(6, "0");
}
