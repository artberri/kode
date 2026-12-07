/**
 * The emails each address was sent from the sign-up and sign-in forms, and when, which the
 * per-address limit counts. An address is kept only as a keyed hash of it (`SecretHasher`), and
 * the jobs Worker deletes what is over a day old.
 */
export abstract class EmailRequestLog {
	/** Notes one request for the address whose keyed hash is `addressKey`, made at `at`. */
	abstract record(addressKey: string, at: Date): Promise<void>;
	/** How many requests for `addressKey` were made after `since`. */
	abstract countSince(addressKey: string, since: Date): Promise<number>;
	/** Deletes every request made at or before `instant`, and answers how many it deleted. */
	abstract deleteMadeBy(instant: Date): Promise<number>;
}
