/**
 * Whether a failed query broke a unique index: D1's message names it, and Drizzle wraps the D1
 * error as its `cause`, so the chain is searched. A repository's `save` answers `conflict` for it
 * (docs/decisions/0020-immutable-aggregates-and-repositories.md) and rethrows anything else.
 */
export function isUniqueViolation(error: unknown): boolean {
	for (let current: unknown = error; current instanceof Error; current = current.cause) {
		if (current.message.includes("UNIQUE constraint failed")) {
			return true;
		}
	}
	return false;
}
