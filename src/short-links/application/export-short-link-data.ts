import { Query } from "@/shared/building-blocks";

import type { ShortLink, ShortLinkStatus } from "../domain/short-link";
import type { ShortLinkRepository } from "./short-link-repository";

/** A short link as its owner's data export shows it: what they gave, with `null` for what they left out. */
export interface ExportedShortLink {
	readonly code: string;
	readonly destination: string;
	readonly title: string | null;
	readonly campaign: {
		readonly source: string | null;
		readonly medium: string | null;
		readonly campaign: string | null;
	};
	readonly status: ShortLinkStatus;
	readonly createdAt: Date;
	/** When its destination, title, campaign or status last changed. */
	readonly updatedAt: Date;
}

/** The short-links slice's part of a person's data export (GDPR Art. 15 and 20). */
export interface ShortLinkData {
	readonly shortLinks: readonly ExportedShortLink[];
}

/**
 * Gathers every short link of one account, newest first, for its data export. Visit stats are
 * anonymous aggregates about visitors, not the owner's data, so they stay out. A query, so it logs
 * nothing.
 */
export class ExportShortLinkData extends Query<string, ShortLinkData> {
	readonly #links: ShortLinkRepository;

	constructor(links: ShortLinkRepository) {
		super();
		this.#links = links;
	}

	protected async handle(accountId: string): Promise<ShortLinkData> {
		const links = await this.#links.findAllByAccount(accountId);
		return { shortLinks: links.map((link) => exported(link)) };
	}
}

function exported(link: ShortLink): ExportedShortLink {
	return {
		code: link.code,
		destination: link.destination,
		title: link.title ?? null,
		campaign: {
			source: link.campaign.source ?? null,
			medium: link.campaign.medium ?? null,
			campaign: link.campaign.campaign ?? null,
		},
		status: link.status,
		createdAt: link.createdAt,
		updatedAt: link.updatedAt,
	};
}
