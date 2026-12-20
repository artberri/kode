import type { SaveResult } from "@/shared/building-blocks";

import type { LinkQrDesignRepository } from "../application/link-qr-design-repository";
import { LinkQrDesign } from "../domain/link-qr-design";
import { QR_DESIGN_VERSION, storedDesignJson, upgradeStoredDesign } from "../domain/stored-design";
import {
	deleteQrDesignByCode,
	deleteQrDesignsByAccount,
	findQrDesignByCode,
	listQrDesignOwners,
	listQrDesignsByAccount,
	saveQrDesign,
} from "./queries";

/** A `qr_designs` row as the queries read it. */
type QrDesignRow = findQrDesignByCode.Row;

/**
 * Saved QR designs in D1's `qr_designs` table, through the slice's Reylo queries
 * (docs/decisions/0028-reylo-d1.md): each written in the current version, whatever version it
 * replaces, and read through `upgradeStoredDesign`, so a row that can't be read gives a design
 * with none, and stays as it is until the next save.
 */
export class D1LinkQrDesignRepository implements LinkQrDesignRepository {
	readonly #db: D1Database;

	constructor(database: D1Database) {
		this.#db = database;
	}

	async save(design: LinkQrDesign): Promise<SaveResult> {
		if (design.design === undefined) {
			throw new Error("A design with nothing readable can't be saved: save a new design.");
		}
		const saved = await saveQrDesign.try(this.#db, {
			id: design.id,
			account_id: design.accountId,
			short_link_code: design.code,
			design: storedDesignJson(design.design),
			design_version: QR_DESIGN_VERSION,
			created_at: design.createdAt.getTime(),
			updated_at: design.updatedAt.getTime(),
		});
		if (saved.error?.code === "SQLITE_CONSTRAINT_UNIQUE") {
			return { status: "conflict" };
		}
		if (saved.error !== undefined) {
			throw new Error(`Saving a QR design failed: ${saved.error.code}`, {
				cause: saved.error,
			});
		}
		return { status: "saved" };
	}

	async findByCode(accountId: string, code: string): Promise<LinkQrDesign | undefined> {
		const row = await findQrDesignByCode.run(this.#db, {
			account_id: accountId,
			short_link_code: code,
		});
		return row === null ? undefined : toLinkQrDesign(row);
	}

	async listByAccount(accountId: string): Promise<readonly LinkQrDesign[]> {
		const rows = await listQrDesignsByAccount.run(this.#db, { account_id: accountId });
		return rows.map((row) => toLinkQrDesign(row));
	}

	async ownerIds(): Promise<readonly string[]> {
		const rows = await listQrDesignOwners.run(this.#db, {});
		return rows.map(({ account_id: accountId }) => accountId);
	}

	async deleteByCode(code: string): Promise<void> {
		await deleteQrDesignByCode.run(this.#db, { short_link_code: code });
	}

	async deleteByAccount(accountId: string): Promise<void> {
		await deleteQrDesignsByAccount.run(this.#db, { account_id: accountId });
	}
}

function toLinkQrDesign(row: QrDesignRow): LinkQrDesign {
	const upgraded = upgradeStoredDesign(row.design_version, parseJson(row.design));
	return LinkQrDesign.restore({
		id: row.id,
		accountId: row.account_id,
		code: row.short_link_code,
		design: upgraded.status === "upgraded" ? upgraded.design : undefined,
		createdAt: new Date(row.created_at),
		updatedAt: new Date(row.updated_at),
	});
}

/** The JSON text as data; text that isn't JSON gives `undefined`, which no version reads. */
function parseJson(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
}
