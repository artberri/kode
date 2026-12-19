import type { BlocklistEntry } from "../domain/blocklist";

// One reader per feed format. Each answers the entries it read, or `undefined` when the text isn't
// a list in that format (an error page, an empty file, a changed layout), so the feed keeps its
// previous entries instead of losing them.

/** A line may fail to read when a file has a few strays, but not when it has many. */
const MAX_UNREADABLE_SHARE = 0.1;

const HOSTNAME = /^(?:[a-z0-9_](?:[a-z0-9_-]*[a-z0-9_])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/u;
const BLOCKING_ADDRESSES = new Set(["0.0.0.0", "127.0.0.1"]);

function dataLines(text: string): string[] {
	return text
		.split("\n")
		.map((line) => line.trim())
		.filter((line) => line !== "" && !line.startsWith("#"));
}

/** The entries read, or `undefined` when none was, or too many lines couldn't be. */
function readEntries(
	lines: readonly string[],
	read: (line: string) => BlocklistEntry | null,
): BlocklistEntry[] | undefined {
	const entries = new Map<string, BlocklistEntry>();
	let unreadable = 0;
	for (const line of lines) {
		const entry = read(line);
		if (entry === null) {
			unreadable += 1;
		} else if (!entries.has(entry.value)) {
			entries.set(entry.value, entry);
		}
	}
	if (entries.size === 0 || unreadable > lines.length * MAX_UNREADABLE_SHARE) {
		return undefined;
	}
	return [...entries.values()];
}

function domain(host: string): BlocklistEntry {
	return { kind: "domain", host, value: host };
}

/** A list of domains, one a line, with `#` comments; also the hosts format (`0.0.0.0 domain`). */
export function parseDomainList(text: string): BlocklistEntry[] | undefined {
	return readEntries(dataLines(text), (line) => {
		const [first = "", second] = line.split(/\s+/u);
		const host = (
			second !== undefined && BLOCKING_ADDRESSES.has(first) ? second : line
		).toLowerCase();
		return HOSTNAME.test(host) ? domain(host) : null;
	});
}

/** A list of URLs, one a line: a bare host is a domain, a path is a URL (its query is dropped). */
export function parseUrlList(text: string): BlocklistEntry[] | undefined {
	return readEntries(dataLines(text), (line) => {
		if (!/^https?:\/\//iu.test(line) || !URL.canParse(line)) {
			return null;
		}
		const url = new URL(line);
		const host = url.hostname.replace(/\.$/u, "");
		const path = url.pathname.replace(/\/+$/u, "");
		if (host === "") {
			return null;
		}
		return path === "" ? domain(host) : { kind: "url", host, value: `${host}${path}` };
	});
}
