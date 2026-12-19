/** The public lists the nightly import downloads (docs/decisions/0033-open-blocklists.md). */
export const BLOCKLIST_FEEDS = [
	"cert-pl",
	"phishunt",
	"shadowwhisperer-malware",
	"shadowwhisperer-scam",
] as const;

export type BlocklistFeed = (typeof BLOCKLIST_FEEDS)[number];

/**
 * One listed address: a whole domain (every host under it is listed), or a URL on a host, which
 * lists the pages whose path starts with its own. `value` identifies the entry inside its feed:
 * the host for a domain, the host and the path for a URL.
 */
export interface BlocklistEntry {
	readonly kind: "domain" | "url";
	readonly host: string;
	readonly value: string;
}
