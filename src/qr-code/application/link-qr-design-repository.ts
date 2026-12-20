import { Repository } from "@/shared/building-blocks";

import type { LinkQrDesign } from "../domain/link-qr-design";

/**
 * Where saved QR designs are kept (docs/decisions/0020-immutable-aggregates-and-repositories.md),
 * one per short link, by its code. Saving answers `conflict` when another design already holds the
 * code, which only another account's can.
 */
export abstract class LinkQrDesignRepository extends Repository<LinkQrDesign> {
	/** The account's design for the code; `undefined` when it has none, even if another account's holds it. */
	abstract findByCode(accountId: string, code: string): Promise<LinkQrDesign | undefined>;
	/** Every design of the account, newest first. */
	abstract listByAccount(accountId: string): Promise<readonly LinkQrDesign[]>;
	/** Each account that holds a design, once, in no particular order. */
	abstract ownerIds(): Promise<readonly string[]>;
	/** Deletes the design saved for the code, if any. */
	abstract deleteByCode(code: string): Promise<void>;
	/** Deletes every design of the account. */
	abstract deleteByAccount(accountId: string): Promise<void>;
}
