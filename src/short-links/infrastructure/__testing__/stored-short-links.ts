import { redirectEntryOf } from "../../application/redirect-directory";
import { D1ShortLinkRepository } from "../d1-short-link-repository";
import { KvRedirectDirectory } from "../kv-redirect-directory";
import { newShortLink, type ShortLinkFixture } from "./fixtures";

/**
 * Stores a new link in D1 and its redirect entry in KV, as creating it does, for tests that run a
 * Worker over real bindings, such as the jobs Worker's.
 */
export async function storeShortLink(
	bindings: { readonly DB: D1Database; readonly LINKS: KVNamespace },
	fixture: ShortLinkFixture,
): Promise<void> {
	const link = newShortLink(fixture);
	const saved = await new D1ShortLinkRepository(bindings.DB).save(link);
	if (saved.status !== "saved") {
		throw new Error(`The code ${link.code} is taken`);
	}
	await new KvRedirectDirectory(bindings.LINKS).put(link.code, redirectEntryOf(link));
}
