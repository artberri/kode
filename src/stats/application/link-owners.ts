/** Who owns short links: the totals of a link that is gone have no owner to keep them for. */
export abstract class LinkOwners {
	/** The account of each of the links that exist, by link id; the others are left out. */
	abstract ownersOf(shortLinkIds: readonly string[]): Promise<ReadonlyMap<string, string>>;
}
