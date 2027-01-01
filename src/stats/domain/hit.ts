import type { UserAgentFacts } from "./user-agent";
import type { Campaign } from "./visit-facts";

/** What a visit was: a short link reached at `/k/` or at `/q/` (a QR code). */
export type HitKind = "click" | "qr";

/** One recorded visit: only the fields STATS_PRIVACY.md lists, and no IP or user agent. */
export interface Hit {
	readonly shortLinkId: string;
	readonly kind: HitKind;
	readonly country: string;
	readonly region: string;
	readonly language: string;
	readonly referrer: string;
	readonly campaign: Campaign;
	readonly userAgent: UserAgentFacts;
	/** The daily visitor hash, or empty when the day had no salt or the request no IP address. */
	readonly visitor: string;
}

/**
 * The order of the blobs of a hit's Analytics Engine event: plan 02 reads it by position, so a new
 * field only ever goes at the end. The index is the link's id; the first double is 1 for a bot.
 */
export const HIT_BLOBS = [
	"kind",
	"country",
	"region",
	"language",
	"device",
	"browser",
	"os",
	"inApp",
	"referrer",
	"utmSource",
	"utmMedium",
	"utmCampaign",
	"visitor",
] as const;

export interface HitDataPoint {
	readonly index: string;
	readonly blobs: readonly string[];
	readonly doubles: readonly number[];
}

/** A hit as the event Analytics Engine keeps, its blobs in `HIT_BLOBS` order. */
export function hitDataPoint(hit: Hit): HitDataPoint {
	const values: Record<(typeof HIT_BLOBS)[number], string> = {
		kind: hit.kind,
		country: hit.country,
		region: hit.region,
		language: hit.language,
		device: hit.userAgent.device,
		browser: hit.userAgent.browser,
		os: hit.userAgent.os,
		inApp: hit.userAgent.inApp,
		referrer: hit.referrer,
		utmSource: hit.campaign.source,
		utmMedium: hit.campaign.medium,
		utmCampaign: hit.campaign.campaign,
		visitor: hit.visitor,
	};
	return {
		index: hit.shortLinkId,
		blobs: HIT_BLOBS.map((name) => values[name]),
		doubles: [hit.userAgent.bot ? 1 : 0],
	};
}
