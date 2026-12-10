import type { RedirectDirectory, RedirectEntry } from "../application/redirect-directory";
import type { ShortLinkCode } from "../domain/short-link-code";

/**
 * A redirect entry as KV keeps it, under its code: the entry with the version of its shape, which
 * the redirect Worker checks before it reads the rest (docs/decisions/0030-short-link-codes.md).
 */
export interface StoredRedirectEntry extends RedirectEntry {
	readonly v: 1;
}

/**
 * The redirect entries in the `LINKS` KV namespace, one JSON value per code, which the redirect
 * Worker reads (docs/decisions/0006-redirect-worker.md). KV is eventually consistent: a change can
 * take up to about a minute to reach every location.
 */
export class KvRedirectDirectory implements RedirectDirectory {
	readonly #kv: KVNamespace;

	constructor(namespace: KVNamespace) {
		this.#kv = namespace;
	}

	/**
	 * Reads the entry's shape by its version. An entry of a version this code doesn't know is an
	 * error, not a missing link: 0030 has the Worker learn a version before any entry is written with it.
	 */
	async get(code: ShortLinkCode): Promise<RedirectEntry | undefined> {
		// Any version, as a newer app may have written it: `v` is checked before the rest is read.
		const stored = await this.#kv.get<Omit<StoredRedirectEntry, "v"> & { readonly v: number }>(
			code,
			"json",
		);
		if (stored === null) {
			return undefined;
		}
		if (stored.v !== 1) {
			throw new Error(`A redirect entry of an unknown version: ${String(stored.v)}`);
		}
		const { destination, status, shortLinkId } = stored;
		return { destination, status, shortLinkId };
	}

	async put(
		code: ShortLinkCode,
		{ destination, status, shortLinkId }: RedirectEntry,
	): Promise<void> {
		const stored: StoredRedirectEntry = { v: 1, destination, status, shortLinkId };
		await this.#kv.put(code, JSON.stringify(stored));
	}

	async remove(code: ShortLinkCode): Promise<void> {
		await this.#kv.delete(code);
	}
}
