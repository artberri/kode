import { uuidv7 } from "@/shared/db/uuidv7";

import { type Campaign, NO_CAMPAIGN } from "../../domain/campaign";
import { type Destination, parseDestination } from "../../domain/destination";
import { ShortLink } from "../../domain/short-link";
import { parseShortLinkCode, type ShortLinkCode } from "../../domain/short-link-code";

// Short links for the slice's adapter tests, built from text the way a person types it.

/** The code, which must pass the chosen-code rules. */
export function shortLinkCode(input: string): ShortLinkCode {
	const parsed = parseShortLinkCode(input);
	if (parsed.status !== "valid") {
		throw new Error(`${input} is not a short link code`);
	}
	return parsed.code;
}

/** The destination, which must pass its rules. */
export function destination(input: string): Destination {
	const parsed = parseDestination(input);
	if (parsed.status !== "valid") {
		throw new Error(`${input} is not a destination`);
	}
	return parsed.destination;
}

/** What a test may set on a new link; the rest has a default. */
export interface ShortLinkFixture {
	readonly accountId: string;
	readonly code: string;
	readonly destination?: string;
	readonly title?: string;
	readonly campaign?: Campaign;
	/** When it is created, which its UUIDv7 id carries, so a later link sorts after it. */
	readonly now?: Date;
}

/** A new active link of the account, under the code, with a fresh UUIDv7 id made at `now`. */
export function newShortLink({
	accountId,
	code,
	destination: typed = "https://example.com/",
	title,
	campaign = NO_CAMPAIGN,
	now = new Date(),
}: ShortLinkFixture): ShortLink {
	return ShortLink.create({
		id: uuidv7(now.getTime()),
		accountId,
		code: shortLinkCode(code),
		destination: destination(typed),
		title,
		campaign,
		now,
	});
}
