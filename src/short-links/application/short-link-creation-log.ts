/**
 * When each account created each of its links, which the daily limit counts, deleted links
 * included, so deleting and creating again doesn't get around it. It keeps no address or code, and
 * the jobs Worker deletes what is over 24 hours old.
 */
export abstract class ShortLinkCreationLog {
	/** Notes that the account created a link at `at`. */
	abstract record(accountId: string, at: Date): Promise<void>;
	/** How many links the account created after `since`. */
	abstract countSince(accountId: string, since: Date): Promise<number>;
	/** Deletes every creation made at or before `instant`, and answers how many it deleted. */
	abstract deleteOlderThan(instant: Date): Promise<number>;
	/** Deletes every creation of the account. */
	abstract deleteByAccount(accountId: string): Promise<void>;
}
