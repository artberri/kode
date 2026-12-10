import { destinationWithCampaign } from "../domain/campaign";
import type { ShortLink, ShortLinkStatus } from "../domain/short-link";
import type { ShortLinkCode } from "../domain/short-link-code";

/** What the redirect Worker reads for a code: where to send a visitor, and whether to. */
export interface RedirectEntry {
	/** The destination with the link's campaign added. */
	readonly destination: string;
	readonly status: ShortLinkStatus;
	readonly shortLinkId: string;
}

/**
 * The redirect entries the redirect Worker reads, one per code of a link that exists
 * (docs/decisions/0006-redirect-worker.md). A deleted link has none.
 */
export abstract class RedirectDirectory {
	/** The code's entry, or `undefined` when it has none. */
	abstract get(code: ShortLinkCode): Promise<RedirectEntry | undefined>;
	/** Writes the code's entry, replacing the one it had. */
	abstract put(code: ShortLinkCode, entry: RedirectEntry): Promise<void>;
	/** Removes the code's entry, if it has one. */
	abstract remove(code: ShortLinkCode): Promise<void>;
}

/** The entry a link's code redirects by. */
export function redirectEntryOf(link: ShortLink): RedirectEntry {
	return {
		destination: destinationWithCampaign(link.destination, link.campaign),
		status: link.status,
		shortLinkId: link.id,
	};
}
