import type { ShortLink, ShortLinkStatus } from "../domain/short-link";

/** A short link as its owner sees it in the dashboard, with its campaign's fields as the form has them. */
export interface ShortLinkView {
	readonly code: string;
	/** As stored, without the campaign: what the owner typed, normalised. */
	readonly destination: string;
	readonly title: string | undefined;
	readonly source: string | undefined;
	readonly medium: string | undefined;
	readonly campaign: string | undefined;
	readonly status: ShortLinkStatus;
	readonly createdAt: Date;
	readonly updatedAt: Date;
}

/** What the queries answer for a link. */
export function shortLinkViewOf(link: ShortLink): ShortLinkView {
	return {
		code: link.code,
		destination: link.destination,
		title: link.title,
		source: link.campaign.source,
		medium: link.campaign.medium,
		campaign: link.campaign.campaign,
		status: link.status,
		createdAt: link.createdAt,
		updatedAt: link.updatedAt,
	};
}
