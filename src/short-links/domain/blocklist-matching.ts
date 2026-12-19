import type { BlocklistEntry } from "./blocklist";

/**
 * Hosts that many unrelated people publish on: a list holding one of them as a whole domain would
 * refuse every page there, so only a listed URL, or a listed subdomain under it, counts
 * (docs/decisions/0033-open-blocklists.md).
 */
const SHARED_HOSTS: ReadonlySet<string> = new Set([
	"azurewebsites.net",
	"blogspot.com",
	"cloudfront.net",
	"codepen.io",
	"docs.google.com",
	"drive.google.com",
	"dropbox.com",
	"firebaseapp.com",
	"forms.gle",
	"github.io",
	"gitlab.io",
	"glitch.me",
	"herokuapp.com",
	"netlify.app",
	"notion.site",
	"onrender.com",
	"pages.dev",
	"repl.co",
	"sites.google.com",
	"storage.googleapis.com",
	"vercel.app",
	"web.app",
	"weebly.com",
	"wixsite.com",
	"workers.dev",
	"wordpress.com",
]);

/** The destination's host and every domain it belongs to, down to two labels: where entries may sit. */
export function hostsToLookUp(host: string): string[] {
	const labels = host.replace(/\.$/u, "").split(".");
	const hosts: string[] = [];
	for (let start = 0; start <= labels.length - 2; start += 1) {
		hosts.push(labels.slice(start).join("."));
	}
	return hosts;
}

/** A path as listed: without its trailing slashes. */
function listedPath(pathname: string): string {
	return pathname.replace(/\/+$/u, "");
}

/**
 * Whether the destination is on the blocklist, given the entries on its host and the domains it
 * belongs to (`hostsToLookUp`): a listed domain (not a shared host as a whole) lists every host
 * under it, and a listed URL lists the pages of its host whose path starts with its own.
 */
export function isListed(destination: string, entries: readonly BlocklistEntry[]): boolean {
	const url = URL.parse(destination);
	if (url === null) {
		return false;
	}
	const host = url.hostname.replace(/\.$/u, "");
	const domains = new Set(hostsToLookUp(host));
	const path = listedPath(url.pathname);
	return entries.some((entry) => {
		if (entry.kind === "domain") {
			return domains.has(entry.host) && !SHARED_HOSTS.has(entry.host);
		}
		return entry.host === host && path.startsWith(entry.value.slice(entry.host.length));
	});
}
