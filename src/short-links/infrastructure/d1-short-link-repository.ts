import type { SaveResult } from "@/shared/building-blocks";

import type {
	ShortLinkListOptions,
	ShortLinkListPage,
	ShortLinkRepository,
} from "../application/short-link-repository";
import { storedDestination } from "../domain/destination";
import { ShortLink, type ShortLinkStatus } from "../domain/short-link";
import { type ShortLinkCode, storedShortLinkCode } from "../domain/short-link-code";
import {
	countShortLinksByAccount,
	countShortLinksOwnedByAccount,
	deleteShortLink,
	deleteShortLinks,
	findShortLinkByCode,
	findShortLinkOwners,
	findShortLinksDueForCheck,
	findShortLinksByAccount,
	issueShortLinkCode,
	listShortLinkOwners,
	listShortLinksByAccount,
	markShortLinksChecked,
	saveShortLink,
} from "./queries";

/** A `short_links` row as the queries read it. */
type ShortLinkRow = findShortLinkByCode.Row;

/** How many ids go to a query: a JSON array of UUIDs this long is about 40 KB. */
const OWNER_BATCH = 1000;

const STATUSES: ReadonlySet<string> = new Set<ShortLinkStatus>(["active", "paused", "blocked"]);

/**
 * Short links in D1's `short_links` table, and every code ever issued in `short_link_codes`, through
 * the slice's Reylo queries (docs/decisions/0028-reylo-d1.md). A code row is never deleted and
 * keeps the id of the link it was issued to, so saving a link under a code another link held, even
 * a deleted one, breaks its unique index and answers `conflict`
 * (docs/decisions/0030-short-link-codes.md). `created_at` and `updated_at` are the link's own.
 */
export class D1ShortLinkRepository implements ShortLinkRepository {
	readonly #db: D1Database;

	constructor(database: D1Database) {
		this.#db = database;
	}

	/**
	 * Issues the link's code, unless it was issued to this link already, then writes the link. A code
	 * issued to a link whose row then fails to write stays taken, as every issued code does.
	 */
	async save(link: ShortLink): Promise<SaveResult> {
		const issued = await issueShortLinkCode.try(this.#db, {
			id: link.id,
			code: link.code,
			created_at: link.createdAt.getTime(),
			updated_at: link.createdAt.getTime(),
		});
		if (issued.error?.code === "SQLITE_CONSTRAINT_UNIQUE") {
			return { status: "conflict" };
		}
		if (issued.error !== undefined) {
			throw new Error(`Issuing a short link code failed: ${issued.error.code}`, {
				cause: issued.error,
			});
		}
		const saved = await saveShortLink.try(this.#db, {
			id: link.id,
			account_id: link.accountId,
			code: link.code,
			destination: link.destination,
			title: link.title ?? null,
			utm_source: link.campaign.source ?? null,
			utm_medium: link.campaign.medium ?? null,
			utm_campaign: link.campaign.campaign ?? null,
			status: link.status,
			created_at: link.createdAt.getTime(),
			updated_at: link.updatedAt.getTime(),
			checked_at: link.checkedAt?.getTime() ?? null,
		});
		if (saved.error?.code === "SQLITE_CONSTRAINT_UNIQUE") {
			return { status: "conflict" };
		}
		if (saved.error !== undefined) {
			throw new Error(`Saving a short link failed: ${saved.error.code}`, {
				cause: saved.error,
			});
		}
		return { status: "saved" };
	}

	async findByCode(code: ShortLinkCode): Promise<ShortLink | undefined> {
		const row = await findShortLinkByCode.run(this.#db, { code });
		return row === null ? undefined : toShortLink(row);
	}

	/**
	 * Matches the search with SQLite's `lower()`, which folds only ASCII letters: `É` doesn't find
	 * `é`, as the in-memory fake doesn't either.
	 */
	async listByAccount(
		accountId: string,
		{ search, after, limit, codes }: ShortLinkListOptions,
	): Promise<ShortLinkListPage> {
		// One JSON parameter: D1 allows 100 bound parameters, and an account can hold 1,000 links.
		const codesParameter = codes === undefined ? "" : JSON.stringify(codes);
		const [rows, { total }] = await Promise.all([
			listShortLinksByAccount.run(this.#db, {
				account_id: accountId,
				search: search ?? "",
				after: after ?? "",
				limit,
				codes: codesParameter,
			}),
			countShortLinksByAccount.run(this.#db, {
				account_id: accountId,
				search: search ?? "",
				codes: codesParameter,
			}),
		]);
		return { links: rows.map((row) => toShortLink(row)), total };
	}

	async findAllByAccount(accountId: string): Promise<readonly ShortLink[]> {
		const rows = await findShortLinksByAccount.run(this.#db, { account_id: accountId });
		return rows.map((row) => toShortLink(row));
	}

	async findDueForCheck(before: Date, limit: number): Promise<readonly ShortLink[]> {
		const rows = await findShortLinksDueForCheck.run(this.#db, {
			before: before.getTime(),
			limit,
		});
		return rows.map((row) => toShortLink(row));
	}

	/** One query for every id, passed as a JSON array, as `deleteMany` does. */
	async markChecked(ids: readonly string[], checkedAt: Date): Promise<void> {
		if (ids.length === 0) {
			return;
		}
		await markShortLinksChecked.run(this.#db, {
			ids: JSON.stringify(ids),
			checked_at: checkedAt.getTime(),
		});
	}

	async findOwners(
		ids: readonly string[],
	): Promise<readonly { readonly id: string; readonly accountId: string }[]> {
		const found: { id: string; accountId: string }[] = [];
		for (let start = 0; start < ids.length; start += OWNER_BATCH) {
			// oxlint-disable-next-line no-await-in-loop -- one query per batch
			const rows = await findShortLinkOwners.run(this.#db, {
				ids: JSON.stringify(ids.slice(start, start + OWNER_BATCH)),
			});
			found.push(...rows.map((row) => ({ id: row.id, accountId: row.account_id })));
		}
		return found;
	}

	async delete(id: string): Promise<void> {
		await deleteShortLink.run(this.#db, { id });
	}

	async countByAccount(accountId: string): Promise<number> {
		const { total } = await countShortLinksOwnedByAccount.run(this.#db, {
			account_id: accountId,
		});
		return total;
	}

	/** Read off the index on `(account_id, id)`, without touching the rows. */
	async ownerIds(): Promise<readonly string[]> {
		const rows = await listShortLinkOwners.run(this.#db, {});
		return rows.map(({ account_id: accountId }) => accountId);
	}

	/**
	 * One query for every id, passed as a JSON array: D1 binds at most 100 parameters to a query, and
	 * each query counts towards a Worker invocation's limit.
	 */
	async deleteMany(ids: readonly string[]): Promise<void> {
		if (ids.length === 0) {
			return;
		}
		await deleteShortLinks.run(this.#db, { ids: JSON.stringify(ids) });
	}
}

function toShortLink(row: ShortLinkRow): ShortLink {
	return ShortLink.restore({
		id: row.id,
		accountId: row.account_id,
		code: storedShortLinkCode(row.code),
		destination: storedDestination(row.destination),
		title: row.title ?? undefined,
		campaign: {
			source: row.utm_source ?? undefined,
			medium: row.utm_medium ?? undefined,
			campaign: row.utm_campaign ?? undefined,
		},
		status: toStatus(row.status),
		createdAt: new Date(row.created_at),
		updatedAt: new Date(row.updated_at),
		checkedAt: row.checked_at === null ? undefined : new Date(row.checked_at),
	});
}

function toStatus(status: string): ShortLinkStatus {
	if (!STATUSES.has(status)) {
		throw new Error(`A stored short link has an unknown status: ${status}`);
	}
	// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- checked against the statuses just above
	return status as ShortLinkStatus;
}
