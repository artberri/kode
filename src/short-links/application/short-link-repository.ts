import { Repository } from "@/shared/building-blocks";

import type { ShortLink } from "../domain/short-link";
import type { ShortLinkCode } from "../domain/short-link-code";

/**
 * Where short links are kept (docs/decisions/0020-immutable-aggregates-and-repositories.md).
 * Saving answers `conflict` when the link's code was ever issued to another link, deleted ones
 * included: a code is never reused, and the database's unique index decides.
 */
export abstract class ShortLinkRepository extends Repository<ShortLink> {
	/** The link that holds the code now: `undefined` when none does, a deleted link's code included. */
	abstract findByCode(code: ShortLinkCode): Promise<ShortLink | undefined>;
	/** Deletes the link; its code stays taken for good. */
	abstract delete(id: string): Promise<void>;
}
