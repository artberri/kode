import type { SaveResult } from "@/shared/building-blocks";

import type {
	ShortLinkListOptions,
	ShortLinkListPage,
	ShortLinkRepository,
} from "../../application/short-link-repository";
import type { ShortLink } from "../../domain/short-link";
import type { ShortLinkCode } from "../../domain/short-link-code";

/**
 * Short links kept in memory, for tests. They are immutable, so the instances are kept as given.
 * Every code ever saved stays taken, by the id of the link it was issued to, as the database's
 * table of codes keeps them.
 */
export class InMemoryShortLinkRepository implements ShortLinkRepository {
	#links: ShortLink[] = [];
	readonly #codes = new Map<string, string>();

	/** Every link stored, oldest first. */
	get all(): readonly ShortLink[] {
		return this.#links;
	}

	/** Every code ever issued, deleted links' included. */
	get codes(): readonly string[] {
		return [...this.#codes.keys()];
	}

	async save(link: ShortLink): Promise<SaveResult> {
		const holder = this.#codes.get(link.code);
		if (holder !== undefined && holder !== link.id) {
			return await Promise.resolve({ status: "conflict" });
		}
		this.#codes.set(link.code, link.id);
		this.#links = [...this.#links.filter((stored) => stored.id !== link.id), link];
		return await Promise.resolve({ status: "saved" });
	}

	async findByCode(code: ShortLinkCode): Promise<ShortLink | undefined> {
		return await Promise.resolve(this.#links.find((link) => link.code === code));
	}

	async listByAccount(
		accountId: string,
		{ search, after, limit, codes }: ShortLinkListOptions,
	): Promise<ShortLinkListPage> {
		const needle = search === undefined ? undefined : lowerAscii(search);
		const matching = this.#links
			.filter((link) => link.accountId === accountId)
			.filter((link) => codes === undefined || codes.includes(link.code))
			.filter(
				(link) =>
					needle === undefined ||
					[link.title ?? "", link.destination, link.code].some((text) =>
						lowerAscii(text).includes(needle),
					),
			)
			.toSorted((a, b) => b.id.localeCompare(a.id));
		const links = matching
			.filter((link) => after === undefined || link.id < after)
			.slice(0, limit);
		return await Promise.resolve({ links, total: matching.length });
	}

	async findAllByAccount(accountId: string): Promise<readonly ShortLink[]> {
		return await Promise.resolve(
			this.#links
				.filter((link) => link.accountId === accountId)
				.toSorted((a, b) => b.id.localeCompare(a.id)),
		);
	}

	async countByAccount(accountId: string): Promise<number> {
		return await Promise.resolve(
			this.#links.filter((link) => link.accountId === accountId).length,
		);
	}

	async ownerIds(): Promise<readonly string[]> {
		return await Promise.resolve([...new Set(this.#links.map((link) => link.accountId))]);
	}

	async findOwners(
		ids: readonly string[],
	): Promise<readonly { readonly id: string; readonly accountId: string }[]> {
		return await Promise.resolve(
			this.#links
				.filter((link) => ids.includes(link.id))
				.map((link) => ({ id: link.id, accountId: link.accountId })),
		);
	}

	async findDueForCheck(before: Date, limit: number): Promise<readonly ShortLink[]> {
		const due = this.#links
			.filter((link) => link.status !== "blocked")
			.filter((link) => link.checkedAt === undefined || link.checkedAt < before)
			.toSorted(
				(a, b) =>
					(a.checkedAt?.getTime() ?? Number.NEGATIVE_INFINITY) -
						(b.checkedAt?.getTime() ?? Number.NEGATIVE_INFINITY) ||
					a.id.localeCompare(b.id),
			);
		return await Promise.resolve(due.slice(0, limit));
	}

	async markChecked(ids: readonly string[], checkedAt: Date): Promise<void> {
		const named = new Set(ids);
		this.#links = this.#links.map((link) =>
			named.has(link.id) ? link.checked(checkedAt) : link,
		);
		await Promise.resolve();
	}

	async deleteMany(ids: readonly string[]): Promise<void> {
		const deleted = new Set(ids);
		this.#links = this.#links.filter((stored) => !deleted.has(stored.id));
		await Promise.resolve();
	}

	async delete(id: string): Promise<void> {
		this.#links = this.#links.filter((stored) => stored.id !== id);
		await Promise.resolve();
	}
}

/** The text with its ASCII letters in lowercase, and every other one as it is, as SQLite's `lower()` folds it. */
function lowerAscii(text: string): string {
	return text.replaceAll(/[A-Z]/gu, (letter) => letter.toLowerCase());
}
