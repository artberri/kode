import { describe, expect, it } from "vitest";

import type { ContentOf, SocialNetwork } from "../../qr-content";
import { encodeSocial, splitMastodonAddress } from "../social";

function social(network: SocialNetwork, username: string, server = "") {
	return encodeSocial({ type: "social", network, username, server });
}

describe("encodeSocial", () => {
	it.each<[SocialNetwork, string, string]>([
		["instagram", "kode.eus", "https://instagram.com/kode.eus"],
		["tiktok", "kode.eus", "https://tiktok.com/@kode.eus"],
		["youtube", "kode-eus", "https://youtube.com/@kode-eus"],
		["x", "kode_eus", "https://x.com/kode_eus"],
		["facebook", "kode.eus", "https://facebook.com/kode.eus"],
		["linkedin", "kode-eus", "https://linkedin.com/in/kode-eus"],
		["bluesky", "kode.bsky.social", "https://bsky.app/profile/kode.bsky.social"],
		["telegram", "kode_eus", "https://t.me/kode_eus"],
		["twitch", "kode_eus", "https://twitch.tv/kode_eus"],
	])("links %s's %s as %s", (network, username, payload) => {
		expect(social(network, username)).toEqual({
			status: "valid",
			encoded: { type: "social", payload, network, username },
		});
	});

	it("links a Mastodon username on its server", () => {
		expect(social("mastodon", "kode", "mastodon.eus")).toEqual({
			status: "valid",
			encoded: {
				type: "social",
				payload: "https://mastodon.eus/@kode",
				network: "mastodon",
				username: "kode",
			},
		});
	});

	it("drops a leading @ and the spaces around", () => {
		expect(social("instagram", " @kode.eus ")).toMatchObject({
			encoded: { payload: "https://instagram.com/kode.eus", username: "kode.eus" },
		});
		expect(social("mastodon", "@kode", " mastodon.eus ")).toMatchObject({
			encoded: { payload: "https://mastodon.eus/@kode" },
		});
	});

	it.each<[SocialNetwork, string, string]>([
		["instagram", "https://www.instagram.com/kode.eus/?hl=eu", "kode.eus"],
		["instagram", "instagram.com/kode.eus", "kode.eus"],
		["tiktok", "https://www.tiktok.com/@kode.eus?lang=eu", "kode.eus"],
		["youtube", "https://m.youtube.com/@kode-eus/videos", "kode-eus"],
		["x", "https://twitter.com/kode_eus", "kode_eus"],
		["x", "x.com/kode_eus#top", "kode_eus"],
		["facebook", "https://m.facebook.com/kode.eus", "kode.eus"],
		["linkedin", "https://www.linkedin.com/in/kode-eus/", "kode-eus"],
		["bluesky", "https://bsky.app/profile/kode.eus", "kode.eus"],
		["telegram", "https://t.me/kode_eus", "kode_eus"],
		["twitch", "https://www.twitch.tv/kode_eus", "kode_eus"],
	])("reduces a pasted %s link, %s, to %s", (network, pasted, username) => {
		expect(social(network, pasted)).toMatchObject({ status: "valid", encoded: { username } });
	});

	it.each<[SocialNetwork, string]>([
		["instagram", "instagram.com/p/abc"],
		["instagram", "https://www.instagram.com/kode.eus/reels/"],
		["facebook", "https://www.facebook.com/profile.php?id=123"],
		["twitch", "twitch.tv/videos/1"],
		["x", "https://x.com/kode_eus/status/1"],
		["linkedin", "https://www.linkedin.com/company/kode"],
	])("refuses a pasted %s link that isn't a profile: %s", (network, pasted) => {
		expect(social(network, pasted)).toEqual({
			status: "invalid",
			problems: [{ field: "username", reason: "invalid" }],
		});
	});

	it("reduces a pasted Mastodon link to its username and server", () => {
		expect(social("mastodon", "https://mastodon.eus/@kode", "")).toMatchObject({
			encoded: { payload: "https://mastodon.eus/@kode", username: "kode" },
		});
	});

	it("keeps a Mastodon server's own www. or m. from a pasted link", () => {
		expect(social("mastodon", "https://m.cmx.im/@kode")).toMatchObject({
			encoded: { payload: "https://m.cmx.im/@kode" },
		});
		expect(social("mastodon", "https://www.example.social/@kode/")).toMatchObject({
			encoded: { payload: "https://www.example.social/@kode" },
		});
	});

	it("takes the server from a Mastodon address, over the server field", () => {
		expect(social("mastodon", "@kode@mastodon.eus", "")).toMatchObject({
			encoded: { payload: "https://mastodon.eus/@kode", username: "kode" },
		});
		expect(social("mastodon", "kode@Mastodon.EUS", "other.social")).toMatchObject({
			encoded: { payload: "https://mastodon.eus/@kode" },
		});
	});

	it("reads a Mastodon server typed as a link", () => {
		expect(social("mastodon", "kode", "https://mastodon.eus/")).toMatchObject({
			encoded: { payload: "https://mastodon.eus/@kode" },
		});
	});

	it("waits for a username, and on Mastodon for its server", () => {
		expect(social("instagram", " @ ")).toEqual({ status: "empty" });
		expect(social("instagram", "")).toEqual({ status: "empty" });
		expect(social("mastodon", "kode", " ")).toEqual({ status: "empty" });
	});

	it.each<[SocialNetwork, string]>([
		["instagram", "kode eus"],
		["instagram", "kode-eus"],
		["instagram", "https://www.tiktok.com/@kode.eus"],
		["tiktok", "kode/eus"],
		["youtube", "kode eus"],
		["x", "kode.eus"],
		["facebook", "kode_eus"],
		["linkedin", "kode.eus"],
		["bluesky", "kode"],
		["bluesky", "kode..eus"],
		["telegram", "kode-eus"],
		["twitch", "kode.eus"],
		["mastodon", "kode eus"],
		["instagram", "kodeñ"],
	])("refuses %s's %j", (network, username) => {
		expect(social(network, username, "mastodon.eus")).toEqual({
			status: "invalid",
			problems: [{ field: "username", reason: "invalid" }],
		});
	});

	it.each(["mastodon", "mastodon .eus", "mastodon.eus/kode", "-mastodon.eus"])(
		"refuses %j as a Mastodon server",
		(server) => {
			expect(social("mastodon", "kode", server)).toEqual({
				status: "invalid",
				problems: [{ field: "server", reason: "invalid" }],
			});
		},
	);

	it("refuses the username and the server at once", () => {
		expect(social("mastodon", "ko de", "mastodon")).toEqual({
			status: "invalid",
			problems: [
				{ field: "username", reason: "invalid" },
				{ field: "server", reason: "invalid" },
			],
		});
	});

	it("ignores the server off Mastodon", () => {
		const content: ContentOf<"social"> = {
			type: "social",
			network: "instagram",
			username: "kode.eus",
			server: "not a server",
		};
		expect(encodeSocial(content)).toMatchObject({ status: "valid" });
	});
});

describe("splitMastodonAddress", () => {
	it.each([
		["@kode@mastodon.eus", { username: "kode", server: "mastodon.eus" }],
		[" kode@mastodon.eus ", { username: "kode", server: "mastodon.eus" }],
	])("splits %j", (typed, split) => {
		expect(splitMastodonAddress(typed)).toEqual(split);
	});

	it.each(["kode", "@kode", "@kode@", "kode@mastodon.eus@x"])("leaves %j alone", (typed) => {
		expect(splitMastodonAddress(typed)).toBeUndefined();
	});
});
