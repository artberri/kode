import type { ShortLink } from "../domain/short-link";
import { type RedirectDirectory, redirectEntryOf } from "./redirect-directory";
import type { ShortLinkRepository } from "./short-link-repository";

/**
 * Saves the changed link, then rewrites its redirect entry. When the entry can't be written, the
 * link is saved back as it was and the error goes on, so the person can retry: the dashboard never
 * shows a destination or a status the redirect doesn't serve. D1 and KV can't share a transaction.
 */
export async function saveWithRedirectEntry(
	{
		links,
		directory,
	}: { readonly links: ShortLinkRepository; readonly directory: RedirectDirectory },
	previous: ShortLink,
	changed: ShortLink,
): Promise<void> {
	await links.save(changed);
	try {
		await directory.put(changed.code, redirectEntryOf(changed));
	} catch (error) {
		await links.save(previous);
		throw error;
	}
}
