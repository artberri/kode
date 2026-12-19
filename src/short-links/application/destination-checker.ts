/** The answer when a destination is on the blocklist: the destination field, refused. */
export interface UnsafeDestination {
	readonly field: "destination";
	readonly reason: "unsafe-destination";
}

/**
 * Checks destinations against the open blocklists the jobs Worker imports each night
 * (docs/decisions/0033-open-blocklists.md). The lists are compared on our own servers: no
 * destination is sent to anyone.
 */
export abstract class DestinationChecker {
	/** The destinations among these that are on the blocklist, as they were given. */
	abstract unsafe(destinations: readonly string[]): Promise<ReadonlySet<string>>;
}
