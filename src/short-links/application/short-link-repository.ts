import { Repository } from "@/shared/building-blocks";

import type { ShortLink } from "../domain/short-link";
import type { ShortLinkCode } from "../domain/short-link-code";

/** Which of an account's links to list. */
export interface ShortLinkListOptions {
	/** Keeps the links whose title, destination or code holds it, ignoring case. */
	readonly search: string | undefined;
	/** The id of the last link of the page before: lists the links older than it, even if it was deleted since. */
	readonly after: string | undefined;
	readonly limit: number;
	/** Keeps only the links with one of these codes; every link while missing, none for an empty list. */
	readonly codes?: readonly string[] | undefined;
}

/** Up to `limit` links, and how many match the search on every page. */
export interface ShortLinkListPage {
	readonly links: readonly ShortLink[];
	readonly total: number;
}

/**
 * Where short links are kept (docs/decisions/0020-immutable-aggregates-and-repositories.md).
 * Saving answers `conflict` when the link's code was ever issued to another link, deleted ones
 * included: a code is never reused, and the database's unique index decides.
 */
export abstract class ShortLinkRepository extends Repository<ShortLink> {
	/** The link that holds the code now: `undefined` when none does, a deleted link's code included. */
	abstract findByCode(code: ShortLinkCode): Promise<ShortLink | undefined>;
	/**
	 * The account's links, newest first: by id, descending, since a UUIDv7 sorts by when it was made
	 * (docs/decisions/0028-reylo-d1.md).
	 */
	abstract listByAccount(
		accountId: string,
		options: ShortLinkListOptions,
	): Promise<ShortLinkListPage>;
	/** Every link of the account, newest first, as `listByAccount` orders them. */
	abstract findAllByAccount(accountId: string): Promise<readonly ShortLink[]>;
	/** How many links the account holds now, deleted ones not counted. */
	abstract countByAccount(accountId: string): Promise<number>;
	/** Each account that owns a link, once, in no particular order. */
	abstract ownerIds(): Promise<readonly string[]>;
	/**
	 * Up to `limit` links whose destination wasn't checked since `before`, those never checked
	 * first, then the oldest check first. A blocked link isn't one: only an edit unblocks it.
	 */
	abstract findDueForCheck(before: Date, limit: number): Promise<readonly ShortLink[]>;
	/** Records `checkedAt` as the check date of the links, in one go, skipping unknown ids. */
	abstract markChecked(ids: readonly string[], checkedAt: Date): Promise<void>;
	/** The id and account of each of the links that exist among `ids`; unknown ids are left out. */
	abstract findOwners(
		ids: readonly string[],
	): Promise<readonly { readonly id: string; readonly accountId: string }[]>;
	/** Deletes the link; its code stays taken for good. */
	abstract delete(id: string): Promise<void>;
	/** Deletes the links in one go, skipping unknown ids; their codes stay taken for good. */
	abstract deleteMany(ids: readonly string[]): Promise<void>;
}
