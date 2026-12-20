import type { SaveResult } from "@/shared/building-blocks";

import type { LinkQrDesignRepository } from "../../application/link-qr-design-repository";
import type { LinkQrDesign } from "../../domain/link-qr-design";

/** Saved QR designs kept in memory, for tests. A code holds one design, as its unique index does. */
export class InMemoryLinkQrDesignRepository implements LinkQrDesignRepository {
	#designs: LinkQrDesign[] = [];

	/** Every design stored, oldest first. */
	get all(): readonly LinkQrDesign[] {
		return this.#designs;
	}

	async save(design: LinkQrDesign): Promise<SaveResult> {
		const holder = this.#designs.find((stored) => stored.code === design.code);
		if (holder !== undefined && holder.id !== design.id) {
			return await Promise.resolve({ status: "conflict" });
		}
		this.#designs = [...this.#designs.filter((stored) => stored.id !== design.id), design];
		return await Promise.resolve({ status: "saved" });
	}

	async findByCode(accountId: string, code: string): Promise<LinkQrDesign | undefined> {
		return await Promise.resolve(
			this.#designs.find((stored) => stored.code === code && stored.accountId === accountId),
		);
	}

	async listByAccount(accountId: string): Promise<readonly LinkQrDesign[]> {
		return await Promise.resolve(
			this.#designs
				.filter((stored) => stored.accountId === accountId)
				.toSorted((a, b) => b.id.localeCompare(a.id)),
		);
	}

	async ownerIds(): Promise<readonly string[]> {
		return await Promise.resolve([...new Set(this.#designs.map((stored) => stored.accountId))]);
	}

	async deleteByCode(code: string): Promise<void> {
		this.#designs = this.#designs.filter((stored) => stored.code !== code);
		await Promise.resolve();
	}

	async deleteByAccount(accountId: string): Promise<void> {
		this.#designs = this.#designs.filter((stored) => stored.accountId !== accountId);
		await Promise.resolve();
	}
}
