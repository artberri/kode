/**
 * What saving an aggregate answers: `conflict` when a unique constraint refused it, as when two
 * requests break the same rule at the same instant; the use case turns that into a failure the
 * person can retry. A failure of the store itself throws
 * (docs/decisions/0020-immutable-aggregates-and-repositories.md).
 */
export type SaveResult = { readonly status: "saved" } | { readonly status: "conflict" };

/**
 * What every repository does, whatever its aggregate: each slice declares its own repository,
 * extending this one with the finders its use cases need. An abstract class, so a container can use
 * it as its own runtime identifier (docs/decisions/0022-command-query-classes-and-diod.md).
 */
// oxlint-disable-next-line typescript/no-unnecessary-type-parameters -- each repository port fixes `Aggregate` once (`extends Repository<Account>`), so `save` takes only its own aggregate
export abstract class Repository<Aggregate> {
	/** Stores the aggregate, replacing what was stored under its id, unless a unique constraint refuses it. */
	abstract save(aggregate: Aggregate): Promise<SaveResult>;
}
