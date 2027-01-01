import type { LinkOwners } from "../../application/link-owners";

/** The links that exist, each with its owner, kept in memory. */
export class InMemoryLinkOwners implements LinkOwners {
	readonly owners = new Map<string, string>();

	async ownersOf(shortLinkIds: readonly string[]): Promise<ReadonlyMap<string, string>> {
		return await Promise.resolve(
			new Map(
				shortLinkIds.flatMap((id) => {
					const owner = this.owners.get(id);
					return owner === undefined ? [] : [[id, owner] as const];
				}),
			),
		);
	}
}
