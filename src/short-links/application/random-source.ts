/** Random numbers to draw short-link codes from. */
export abstract class RandomSource {
	/** A random 32-bit unsigned integer. */
	abstract uint32(): number;
}
