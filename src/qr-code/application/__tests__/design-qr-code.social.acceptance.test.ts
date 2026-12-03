import { describe, expect, it } from "vitest";

import type { ContentOf, SocialNetwork } from "../../domain/qr-content";
import { defaultDesign } from "../../domain/qr-design";
import { FixedMatrixEncoder } from "../../infrastructure/__testing__/fixed-matrix-encoder";
import { designQrCode } from "../design-qr-code";

function social(network: SocialNetwork, username: string, server = ""): ContentOf<"social"> {
	return { type: "social", network, username, server };
}

function design(content: ContentOf<"social">) {
	const encoder = new FixedMatrixEncoder();
	return {
		result: designQrCode({ content, design: defaultDesign("Eskaneatu") }, { encoder }),
		encoder,
	};
}

describe("designQrCode's Sare sozialak", () => {
	it.each([
		{ content: social("instagram", "kode.eus"), payload: "https://instagram.com/kode.eus" },
		{ content: social("tiktok", "@kode.eus"), payload: "https://tiktok.com/@kode.eus" },
		{ content: social("youtube", "kode-eus"), payload: "https://youtube.com/@kode-eus" },
		{ content: social("x", "kode_eus"), payload: "https://x.com/kode_eus" },
		{ content: social("facebook", "kode.eus"), payload: "https://facebook.com/kode.eus" },
		{ content: social("linkedin", "kode-eus"), payload: "https://linkedin.com/in/kode-eus" },
		{
			content: social("mastodon", "kode", "mastodon.eus"),
			payload: "https://mastodon.eus/@kode",
		},
		{
			content: social("bluesky", "kode.bsky.social"),
			payload: "https://bsky.app/profile/kode.bsky.social",
		},
		{ content: social("telegram", "kode_eus"), payload: "https://t.me/kode_eus" },
		{ content: social("twitch", "kode_eus"), payload: "https://twitch.tv/kode_eus" },
	])("encodes a profile as its link: $payload", ({ content, payload }) => {
		const { result, encoder } = design(content);
		expect(result).toMatchObject({ status: "ready", encoded: { type: "social", payload } });
		expect(encoder.encoded).toEqual([payload]);
	});

	it("reduces a pasted profile link to its username", () => {
		const { result } = design(social("instagram", "https://www.instagram.com/kode.eus/"));
		expect(result).toMatchObject({
			status: "ready",
			encoded: { payload: "https://instagram.com/kode.eus", username: "kode.eus" },
		});
	});

	it("reads a whole Mastodon address from the username field", () => {
		const { result } = design(social("mastodon", "@izena@mastodon.eus"));
		expect(result).toMatchObject({
			status: "ready",
			encoded: { payload: "https://mastodon.eus/@izena" },
		});
	});

	it("refuses a username with a space, without encoding anything", () => {
		const { result, encoder } = design(social("instagram", "kode eus"));
		expect(result).toEqual({
			status: "invalid",
			problems: [{ field: "username", reason: "invalid" }],
		});
		expect(encoder.encoded).toEqual([]);
	});

	it("waits for a Mastodon server", () => {
		expect(design(social("mastodon", "kode")).result).toEqual({ status: "empty" });
	});
});
