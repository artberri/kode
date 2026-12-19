import type { Campaign } from "./campaign";
import type { Destination } from "./destination";
import type { ShortLinkCode } from "./short-link-code";
import type { ShortLinkDetails } from "./short-link-details";

/** The longest a short link's title can be, in characters. */
export const TITLE_MAX_LENGTH = 100;

/**
 * Whether a short link redirects (`active`), sends its visitors to the paused-link page (`paused`)
 * or to the blocked-link page, because its destination is on the blocklist (`blocked`).
 */
export type ShortLinkStatus = "active" | "paused" | "blocked";

/** What a short link is made of: what `restore` takes. */
export interface ShortLinkProps {
	/** A UUIDv7. */
	readonly id: string;
	/** The account that owns it. */
	readonly accountId: string;
	/** Fixed for good once the link is created. */
	readonly code: ShortLinkCode;
	readonly destination: Destination;
	/** A name its owner gives it, shown only to them. */
	readonly title: string | undefined;
	readonly campaign: Campaign;
	readonly status: ShortLinkStatus;
	readonly createdAt: Date;
	/** When its destination, title, campaign or status last changed. */
	readonly updatedAt: Date;
	/** When its destination was last checked against the blocklist; `undefined` when it never was. */
	readonly checkedAt?: Date | undefined;
}

/** What a new short link starts from. */
export interface NewShortLink {
	readonly id: string;
	readonly accountId: string;
	readonly code: ShortLinkCode;
	readonly destination: Destination;
	readonly title: string | undefined;
	readonly campaign: Campaign;
	readonly now: Date;
	/** Set when the destination was checked against the blocklist before the link was made. */
	readonly checked?: boolean;
}

export type ShortLinkTitleResult =
	| { readonly status: "valid"; readonly title: string | undefined }
	| { readonly status: "invalid"; readonly reason: "title-too-long" };

/** Checks a title as typed: trimmed, empty meaning none, at most 100 characters. */
export function parseShortLinkTitle(input?: string): ShortLinkTitleResult {
	const title = input?.trim() ?? "";
	if (title.length > TITLE_MAX_LENGTH) {
		return { status: "invalid", reason: "title-too-long" };
	}
	return { status: "valid", title: title === "" ? undefined : title };
}

/**
 * A short address on `kode.eus` that redirects to a destination its owner can change. It is
 * immutable: frozen once built, and a change returns a new link
 * (docs/decisions/0020-immutable-aggregates-and-repositories.md).
 */
export class ShortLink implements ShortLinkProps {
	/** Only for its type: a private member makes `ShortLink` nominal, so a look-alike object isn't one. */
	declare private readonly nominal: never;

	readonly id: string;
	readonly accountId: string;
	readonly code: ShortLinkCode;
	readonly destination: Destination;
	readonly title: string | undefined;
	/** A frozen copy of the campaign it was given. */
	readonly campaign: Campaign;
	readonly status: ShortLinkStatus;
	/** Copies of the dates it was given: `Object.freeze` can't stop a `Date` changing, so leave them as they are. */
	readonly createdAt: Date;
	readonly updatedAt: Date;
	readonly checkedAt: Date | undefined;

	private constructor(props: ShortLinkProps) {
		this.id = props.id;
		this.accountId = props.accountId;
		this.code = props.code;
		this.destination = props.destination;
		this.title = props.title;
		this.campaign = Object.freeze({ ...props.campaign });
		this.status = props.status;
		this.createdAt = new Date(props.createdAt);
		this.updatedAt = new Date(props.updatedAt);
		this.checkedAt = props.checkedAt === undefined ? undefined : new Date(props.checkedAt);
		Object.freeze(this);
	}

	/** A new link, active from `now`, under a fresh UUIDv7. */
	static create({ now, checked = false, ...link }: NewShortLink): ShortLink {
		return new ShortLink({
			...link,
			status: "active",
			createdAt: now,
			updatedAt: now,
			checkedAt: checked ? now : undefined,
		});
	}

	/** A link as it was stored. */
	static restore(props: ShortLinkProps): ShortLink {
		return new ShortLink(props);
	}

	/** The link leading to a new destination, under a new title and campaign, changed `now`; its code stays. */
	edit(details: ShortLinkDetails, now: Date): ShortLink {
		return this.#with({ ...details, updatedAt: now });
	}

	/** The link with its destination recorded as checked against the blocklist `now`; nothing else changes. */
	checked(now: Date): ShortLink {
		return this.#with({ checkedAt: now });
	}

	/** The link sending its visitors to the paused-link page from `now`; a paused or blocked link stays as it is. */
	pause(now: Date): ShortLink {
		return this.status === "active" ? this.#with({ status: "paused", updatedAt: now }) : this;
	}

	/** The link redirecting again from `now`; an active or blocked link stays as it is. */
	resume(now: Date): ShortLink {
		return this.status === "paused" ? this.#with({ status: "active", updatedAt: now }) : this;
	}

	/** The link sending its visitors to the blocked-link page from `now`, its destination checked `now`. */
	block(now: Date): ShortLink {
		return this.#with({ status: "blocked", updatedAt: now, checkedAt: now });
	}

	/** The link redirecting again from `now` once its destination is clean; any other link stays as it is. */
	unblock(now: Date): ShortLink {
		return this.status === "blocked" ? this.#with({ status: "active", updatedAt: now }) : this;
	}

	/** A copy of the link with some of its props changed. */
	#with(changes: Partial<ShortLinkProps>): ShortLink {
		return new ShortLink({
			id: this.id,
			accountId: this.accountId,
			code: this.code,
			destination: this.destination,
			title: this.title,
			campaign: this.campaign,
			status: this.status,
			createdAt: this.createdAt,
			updatedAt: this.updatedAt,
			checkedAt: this.checkedAt,
			...changes,
		});
	}
}
