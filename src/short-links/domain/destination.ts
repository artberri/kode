/** The longest destination KODE keeps, as stored, in characters. */
export const DESTINATION_MAX_LENGTH = 2048;

/** The hosts whose `/k/` and `/q/` paths are KODE's own short links. */
const KODE_HOSTS: ReadonlySet<string> = new Set(["kode.eus", "www.kode.eus"]);

/** Other URL shorteners: a link to one would only add a hop, and hides where it ends. */
const OTHER_SHORTENERS: ReadonlySet<string> = new Set([
	"adf.ly",
	"amzn.to",
	"bit.do",
	"bit.ly",
	"bl.ink",
	"buff.ly",
	"cutt.ly",
	"dlvr.it",
	"fb.me",
	"goo.gl",
	"ift.tt",
	"is.gd",
	"lnkd.in",
	"ow.ly",
	"rb.gy",
	"rebrand.ly",
	"s.id",
	"shorturl.at",
	"soo.gd",
	"t.co",
	"t.ly",
	"tiny.cc",
	"tinyurl.com",
	"trib.al",
	"v.gd",
	"wp.me",
]);

/**
 * The address a short link leads to: an `http` or `https` URL as the URL parser normalises it,
 * with a lowercase host, an accented domain in its ASCII (punycode) form.
 */
export type Destination = string & { readonly __brand: "Destination" };

export type DestinationResult =
	| { readonly status: "valid"; readonly destination: Destination }
	| {
			readonly status: "invalid";
			readonly reason:
				| "invalid-destination"
				| "unsupported-scheme"
				| "too-long"
				| "loop"
				| "ip-address"
				| "other-shortener";
	  };

/** The one place a string becomes a destination: the caller has checked its rules. */
function brand(destination: string): Destination {
	// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the brand marks what passed the checks
	return destination as Destination;
}

/**
 * A destination read back from where it was kept, which was checked when it was set. Its rules
 * aren't checked again: a rule added since then doesn't change a link nobody edited.
 */
export function storedDestination(stored: string): Destination {
	return brand(stored);
}

/**
 * Whether the text starts with a scheme of its own (`https://`, `mailto:`), rather than a host and
 * its port (`example.com:8080`, `localhost:3000`), which gets `https://` in front.
 */
function hasScheme(text: string): boolean {
	const match = /^([a-z][a-z0-9+.-]*):(.?)/iu.exec(text);
	if (match === null) {
		return false;
	}
	const [, scheme = "", next = ""] = match;
	return (
		text.slice(scheme.length).startsWith("://") || (!scheme.includes(".") && !/\d/u.test(next))
	);
}

/** The path as a server would read it: percent-decoded where it can be. */
function decodedPath(pathname: string): string {
	try {
		return decodeURIComponent(pathname);
	} catch {
		return pathname;
	}
}

/** Whether the host is an IP address: the URL parser writes IPv4 in dots and IPv6 in brackets. */
function isIpAddress(hostname: string): boolean {
	return hostname.startsWith("[") || /^\d{1,3}(?:\.\d{1,3}){3}$/u.test(hostname);
}

/** Whether the URL is on another URL shortener, with or without `www.`. */
function isOtherShortener(hostname: string): boolean {
	return OTHER_SHORTENERS.has(hostname.replace(/\.$/u, "").replace(/^www\./u, ""));
}

/** Whether the URL is one of KODE's short links, which would redirect to itself or another link. */
function isShortLink(url: URL): boolean {
	const host = url.hostname.replace(/\.$/u, "");
	return KODE_HOSTS.has(host) && /^\/[kq](?:\/|$)/iu.test(decodedPath(url.pathname));
}

/**
 * Checks a destination someone typed: trimmed, given `https://` when typed without a scheme, then
 * an `http` or `https` URL with a host that has a dot, no user name or password before its host
 * (`https://bank.example@evil.example/`), not an IP address, not on another URL shortener, not one of
 * KODE's short links, and at most 2,048 characters as stored.
 */
export function parseDestination(input: string): DestinationResult {
	const text = input.trim();
	if (text.length > DESTINATION_MAX_LENGTH) {
		return { status: "invalid", reason: "too-long" };
	}
	const url = URL.parse(hasScheme(text) ? text : `https://${text}`);
	if (url === null) {
		return { status: "invalid", reason: "invalid-destination" };
	}
	if (url.protocol !== "http:" && url.protocol !== "https:") {
		return { status: "invalid", reason: "unsupported-scheme" };
	}
	if (url.username !== "" || url.password !== "") {
		return { status: "invalid", reason: "invalid-destination" };
	}
	if (isIpAddress(url.hostname)) {
		return { status: "invalid", reason: "ip-address" };
	}
	if (!url.hostname.includes(".")) {
		return { status: "invalid", reason: "invalid-destination" };
	}
	if (isOtherShortener(url.hostname)) {
		return { status: "invalid", reason: "other-shortener" };
	}
	if (isShortLink(url)) {
		return { status: "invalid", reason: "loop" };
	}
	if (url.href.length > DESTINATION_MAX_LENGTH) {
		return { status: "invalid", reason: "too-long" };
	}
	return { status: "valid", destination: brand(url.href) };
}
