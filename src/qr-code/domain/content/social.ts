import type { ContentEncoding, ContentOf, ContentProblem, SocialNetwork } from "../qr-content";

/** A domain of two or more labels, as a Bluesky handle or a Mastodon server is: "mastodon.eus". */
const DOMAIN = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/iu;

interface NetworkRule {
	/** The hosts its profile links live on, without "www." or "m.". */
	readonly hosts: readonly string[];
	/** What comes between the host and the username: "@", "in/", "profile/". */
	readonly path: string;
	/** The characters, and shape, a username may have in the profile's path. */
	readonly username: RegExp;
}

/** Each network but Mastodon, whose host is the person's server. */
const RULES: { readonly [Network in Exclude<SocialNetwork, "mastodon">]: NetworkRule } = {
	instagram: { hosts: ["instagram.com"], path: "", username: /^[a-z0-9._]+$/iu },
	tiktok: { hosts: ["tiktok.com"], path: "@", username: /^[a-z0-9._]+$/iu },
	youtube: { hosts: ["youtube.com"], path: "@", username: /^[a-z0-9._-]+$/iu },
	x: { hosts: ["x.com", "twitter.com"], path: "", username: /^\w+$/iu },
	// "profile.php?id=…" is a profile without a username: there is none to keep.
	facebook: { hosts: ["facebook.com"], path: "", username: /^(?!.*\.php$)[a-z0-9.]+$/iu },
	linkedin: { hosts: ["linkedin.com"], path: "in/", username: /^[a-z0-9-]+$/iu },
	bluesky: { hosts: ["bsky.app"], path: "profile/", username: DOMAIN },
	telegram: { hosts: ["t.me", "telegram.me"], path: "", username: /^\w+$/iu },
	twitch: { hosts: ["twitch.tv"], path: "", username: /^\w+$/iu },
};

const MASTODON_USERNAME = /^[a-z0-9_.-]+$/iu;

/** A Mastodon address typed whole: "@kode@mastodon.eus" or "kode@mastodon.eus". */
const MASTODON_ADDRESS = /^@?([^@\s/:]+)@([^@\s/]+)$/u;

/** "https://www.instagram.com/kode.eus/?hl=eu" as its whole host and path: "www.instagram.com", "kode.eus/". */
function readLink(typed: string): { readonly host: string; readonly path: string } | undefined {
	const match = /^(?:https?:\/\/)?([^/?#\s]+)\/([^?#]*)/iu.exec(typed);
	if (match === null) {
		return undefined;
	}
	const [, host = "", path = ""] = match;
	return { host: host.toLowerCase(), path };
}

/** The big networks' own aliases for their host, which a pasted link may carry. */
const HOST_ALIASES = /^(?:www|m|mobile)\./u;

/**
 * A pasted profile link of this network as its username; anything else as typed, which the rule
 * then refuses. The username must be the whole path, so "instagram.com/p/abc" is no profile; after
 * an "@" it is a profile for sure, and a tab such as "/videos" may follow.
 */
function usernameOf(rule: NetworkRule, typed: string): string {
	const link = readLink(typed);
	if (
		link === undefined ||
		!rule.hosts.includes(link.host.replace(HOST_ALIASES, "")) ||
		!link.path.startsWith(rule.path)
	) {
		return typed;
	}
	const [name = "", ...rest] = link.path.slice(rule.path.length).split("/");
	const whole = rest.length === 0 || (rest.length === 1 && rest[0] === "");
	return whole || rule.path === "@" ? name : typed;
}

/** "@kode@mastodon.eus" as its username and server, when typed whole. */
export function splitMastodonAddress(
	typed: string,
): { readonly username: string; readonly server: string } | undefined {
	const match = MASTODON_ADDRESS.exec(typed.trim());
	if (match === null) {
		return undefined;
	}
	const [, username = "", server = ""] = match;
	return { username, server };
}

/** The server as a bare host: "https://mastodon.eus/" is "mastodon.eus". */
function bareServer(typed: string): string {
	return typed
		.trim()
		.replace(/^https?:\/\//iu, "")
		.replace(/\/$/u, "")
		.toLowerCase();
}

/** A Mastodon profile: typed whole, pasted as a link, or a username and a server apart. */
function readMastodon(username: string, server: string): { username: string; server: string } {
	const split = splitMastodonAddress(username);
	if (split !== undefined) {
		return { username: split.username, server: bareServer(split.server) };
	}
	const link = readLink(username);
	if (link?.path.startsWith("@") === true) {
		return { username: link.path.slice(1).split("/")[0] ?? "", server: link.host };
	}
	return { username, server: bareServer(server) };
}

function valid(network: SocialNetwork, username: string, payload: string): ContentEncoding {
	return { status: "valid", encoded: { type: "social", payload, network, username } };
}

function encodeMastodon(typed: string, typedServer: string): ContentEncoding {
	const { username, server } = readMastodon(typed, typedServer);
	if (username === "") {
		return { status: "empty" };
	}
	const problems: ContentProblem[] = [
		...(MASTODON_USERNAME.test(username)
			? []
			: [{ field: "username", reason: "invalid" } as const]),
		...(server === "" || DOMAIN.test(server)
			? []
			: [{ field: "server", reason: "invalid" } as const]),
	];
	if (problems.length > 0) {
		return { status: "invalid", problems };
	}
	if (server === "") {
		return { status: "empty" };
	}
	return valid("mastodon", username, `https://${server}/@${username}`);
}

/**
 * A social profile as its link over https: the network's host and path, then the username, with
 * a leading "@" dropped and a pasted profile link reduced to it. Mastodon's host is the server.
 */
export function encodeSocial({ network, username, server }: ContentOf<"social">): ContentEncoding {
	const typed = username.trim().replace(/^@/u, "");
	if (network === "mastodon") {
		return encodeMastodon(typed, server);
	}
	if (typed === "") {
		return { status: "empty" };
	}
	const rule = RULES[network];
	const name = usernameOf(rule, typed);
	if (!rule.username.test(name)) {
		return { status: "invalid", problems: [{ field: "username", reason: "invalid" }] };
	}
	return valid(network, name, `https://${rule.hosts[0] ?? ""}/${rule.path}${name}`);
}
