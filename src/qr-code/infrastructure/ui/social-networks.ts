import type { IconName } from "@/shared/ui/icon";

import type { SocialNetwork } from "../../domain/qr-content";

interface SocialNetworkUi {
	/** The brand's own name, the same in Basque. */
	readonly label: string;
	readonly icon: IconName;
	/** The ink chip before the username: the profile link up to it. */
	readonly prefix: string;
	/** A username the network takes, for the error. */
	readonly example: string;
}

/** Each network as the page shows it, in the design system's order. */
export const SOCIAL_NETWORK_UI: { readonly [Network in SocialNetwork]: SocialNetworkUi } = {
	instagram: {
		label: "Instagram",
		icon: "brand-instagram",
		prefix: "instagram.com/",
		example: "kode.eus",
	},
	tiktok: { label: "TikTok", icon: "brand-tiktok", prefix: "tiktok.com/@", example: "kode.eus" },
	youtube: {
		label: "YouTube",
		icon: "brand-youtube",
		prefix: "youtube.com/@",
		example: "kode-eus",
	},
	x: { label: "X", icon: "brand-x", prefix: "x.com/", example: "kode_eus" },
	facebook: {
		label: "Facebook",
		icon: "brand-facebook",
		prefix: "facebook.com/",
		example: "kode.eus",
	},
	linkedin: {
		label: "LinkedIn",
		icon: "brand-linkedin",
		prefix: "linkedin.com/in/",
		example: "kode-eus",
	},
	mastodon: { label: "Mastodon", icon: "brand-mastodon", prefix: "@", example: "kode" },
	bluesky: {
		label: "Bluesky",
		icon: "brand-bluesky",
		prefix: "bsky.app/profile/",
		example: "kode.bsky.social",
	},
	telegram: { label: "Telegram", icon: "brand-telegram", prefix: "t.me/", example: "kode_eus" },
	twitch: { label: "Twitch", icon: "brand-twitch", prefix: "twitch.tv/", example: "kode_eus" },
};
