import { fileURLToPath } from "node:url";

import { getPlatformProxy } from "wrangler";

import type { RedirectDirectory, RedirectEntry } from "../../application/redirect-directory";
import type { ShortLinkCode } from "../../domain/short-link-code";
import { KvRedirectDirectory, type StoredRedirectEntry } from "../kv-redirect-directory";
import { InMemoryRedirectDirectory } from "./in-memory-redirect-directory";

// What the redirect directory's contract test runs against: the fake and the KV adapter on a local
// KV namespace, so the fake the acceptance tests use can't drift from KV.

/** A directory opened for one suite. */
export interface OpenRedirectBackend {
	readonly directory: RedirectDirectory;
	/** The entry the directory holds for the code, as the redirect Worker would read it. */
	read(code: ShortLinkCode): Promise<RedirectEntry | undefined>;
	dispose(): Promise<void>;
}

export interface RedirectBackend {
	readonly name: string;
	open(): Promise<OpenRedirectBackend>;
}

const inMemory: RedirectBackend = {
	name: "in memory",
	open: async () => {
		const directory = new InMemoryRedirectDirectory();
		return await Promise.resolve({
			directory,
			read: async (code: ShortLinkCode) => await Promise.resolve(directory.entries.get(code)),
			dispose: async () => {
				await Promise.resolve();
			},
		});
	},
};

/** A local KV namespace for one suite: the app's `LINKS` binding, in memory only. */
export async function startLocalKv(): Promise<{
	readonly binding: KVNamespace;
	readonly dispose: () => Promise<void>;
}> {
	const proxy = await getPlatformProxy<Pick<CloudflareEnv, "LINKS">>({
		configPath: fileURLToPath(new URL("../../../../wrangler.jsonc", import.meta.url)),
		persist: false,
	});
	return { binding: proxy.env.LINKS, dispose: proxy.dispose };
}

/** The entry KV holds, without the version of its shape. */
function withoutVersion({ v: _version, ...entry }: StoredRedirectEntry): RedirectEntry {
	return entry;
}

const kv: RedirectBackend = {
	name: "KV",
	open: async () => {
		const local = await startLocalKv();
		return {
			directory: new KvRedirectDirectory(local.binding),
			read: async (code: ShortLinkCode) => {
				const stored = await local.binding.get<StoredRedirectEntry>(code, "json");
				return stored === null ? undefined : withoutVersion(stored);
			},
			dispose: local.dispose,
		};
	},
};

/** Every directory the contract test runs against. */
export const REDIRECT_BACKENDS: readonly RedirectBackend[] = [inMemory, kv];
