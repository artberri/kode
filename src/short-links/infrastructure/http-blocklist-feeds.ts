import type { BlocklistDownload, BlocklistFeeds } from "../application/blocklist-feeds";
import type { BlocklistEntry, BlocklistFeed } from "../domain/blocklist";
import { parseDomainList, parseUrlList } from "./blocklist-parsers";

interface FeedSource {
	readonly url: string;
	readonly parse: (text: string) => BlocklistEntry[] | undefined;
}

const SHADOW_WHISPERER =
	"https://raw.githubusercontent.com/ShadowWhisperer/BlockLists/master/Lists";

// Each feed's licence allows commercial use (docs/decisions/0033-open-blocklists.md).
const SOURCES: Readonly<Record<BlocklistFeed, FeedSource>> = {
	"cert-pl": { url: "https://hole.cert.pl/domains/v2/domains.txt", parse: parseDomainList },
	phishunt: { url: "https://phishunt.io/feed.txt", parse: parseUrlList },
	"shadowwhisperer-malware": { url: `${SHADOW_WHISPERER}/Malware`, parse: parseDomainList },
	"shadowwhisperer-scam": { url: `${SHADOW_WHISPERER}/Scam`, parse: parseDomainList },
};

/** A feed that hasn't answered by now is left for the next night. */
const TIMEOUT_MS = 60_000;

/**
 * Downloads the public blocklists over HTTPS with `fetch`: a plain GET of a public file, sending
 * nothing about KODE, its accounts or its links. A feed that fails, answers an error or isn't in
 * the format its reader expects is `unavailable`.
 */
export class HttpBlocklistFeeds implements BlocklistFeeds {
	readonly #fetch: typeof fetch;

	// The default calls the global `fetch` at each request: workerd refuses one called as a method.
	constructor(fetcher: typeof fetch = async (input, init) => await fetch(input, init)) {
		this.#fetch = fetcher;
	}

	async download(feed: BlocklistFeed): Promise<BlocklistDownload> {
		const source = SOURCES[feed];
		try {
			const response = await this.#fetch(source.url, {
				signal: AbortSignal.timeout(TIMEOUT_MS),
			});
			if (!response.ok) {
				return { status: "unavailable" };
			}
			const entries = source.parse(await response.text());
			return entries === undefined
				? { status: "unavailable" }
				: { status: "downloaded", entries };
		} catch {
			return { status: "unavailable" };
		}
	}
}
