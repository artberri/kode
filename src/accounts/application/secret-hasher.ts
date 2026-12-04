/** Turns the secrets an email carries into what may be stored, so reading the store signs no one in. */
export abstract class SecretHasher {
	/** A hash of a session's secret: 32 random bytes need no key. */
	abstract hashToken(token: string): Promise<string>;
	/** A keyed hash of a 6-digit code, which a plain hash would give away in a moment. */
	abstract hmacCode(code: string): Promise<string>;
}
