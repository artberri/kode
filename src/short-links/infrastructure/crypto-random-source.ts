import type { RandomSource } from "../application/random-source";

/** Random numbers from the platform's cryptographic source, Web Crypto, on Node and workerd alike. */
export class CryptoRandomSource implements RandomSource {
	uint32(): number {
		const [value = 0] = crypto.getRandomValues(new Uint32Array(1));
		return value;
	}
}
