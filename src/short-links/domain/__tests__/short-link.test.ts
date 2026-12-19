import { describe, expect, it } from "vitest";

import { type Campaign, NO_CAMPAIGN } from "../campaign";
import { type Destination, parseDestination } from "../destination";
import { parseShortLinkTitle, ShortLink } from "../short-link";
import { parseShortLinkCode, type ShortLinkCode } from "../short-link-code";

function code(input: string): ShortLinkCode {
	const parsed = parseShortLinkCode(input);
	if (parsed.status !== "valid") {
		throw new Error(`${input} is not a code`);
	}
	return parsed.code;
}

function destination(input: string): Destination {
	const parsed = parseDestination(input);
	if (parsed.status !== "valid") {
		throw new Error(`${input} is not a destination`);
	}
	return parsed.destination;
}

const CREATED_AT = new Date("2026-12-10T10:00:00.123Z");
const CAMPAIGN: Campaign = { source: "newsletter", medium: undefined, campaign: "gabonak" };
const NEW = {
	id: "0193a1b2-0000-7000-8000-000000000001",
	accountId: "0193a1b2-0000-7000-8000-0000000000aa",
	code: code("abc234"),
	destination: destination("https://example.com/"),
	title: "Gabonak",
	campaign: CAMPAIGN,
};
const PROPS = { ...NEW, status: "active", createdAt: CREATED_AT, updatedAt: CREATED_AT } as const;

describe("ShortLink", () => {
	it("creates an active link, created and changed now", () => {
		expect(ShortLink.create({ ...NEW, now: CREATED_AT })).toMatchObject(PROPS);
	});

	it("restores a link as it was stored, equal to the one created", () => {
		expect(ShortLink.restore(PROPS)).toStrictEqual(
			ShortLink.create({ ...NEW, now: CREATED_AT }),
		);
	});

	it("restores a paused link with no title or campaign", () => {
		const paused = ShortLink.restore({
			...PROPS,
			title: undefined,
			campaign: NO_CAMPAIGN,
			status: "paused",
		});

		expect(paused).toMatchObject({ status: "paused", title: undefined, campaign: NO_CAMPAIGN });
	});

	it("tells two links apart by what they hold", () => {
		expect(ShortLink.restore(PROPS)).not.toStrictEqual(
			ShortLink.restore({ ...PROPS, code: code("xyz789") }),
		);
	});

	it("keeps its own copy of its dates and campaign", () => {
		const createdAt = new Date(CREATED_AT);
		const campaign = { ...CAMPAIGN };
		const link = ShortLink.restore({ ...PROPS, createdAt, updatedAt: createdAt, campaign });

		createdAt.setTime(0);
		campaign.source = "changed";

		expect(link.createdAt).toEqual(CREATED_AT);
		expect(link.updatedAt).toEqual(CREATED_AT);
		expect(link.campaign).toStrictEqual(CAMPAIGN);
	});

	it("edits into a new link with the new details, changed now, keeping its code and status", () => {
		const link = ShortLink.restore({ ...PROPS, status: "paused" });
		const now = new Date("2026-12-11T09:00:00.000Z");
		const details = {
			destination: destination("example.org"),
			title: undefined,
			campaign: NO_CAMPAIGN,
		};

		expect(link.edit(details, now)).toStrictEqual(
			ShortLink.restore({ ...PROPS, ...details, status: "paused", updatedAt: now }),
		);
		expect(link).toStrictEqual(ShortLink.restore({ ...PROPS, status: "paused" }));
	});

	it("pauses and resumes into a new link changed now, and stays the same when it is already so", () => {
		const active = ShortLink.restore(PROPS);
		const now = new Date("2026-12-11T09:00:00.000Z");
		const paused = active.pause(now);

		expect(paused).toStrictEqual(
			ShortLink.restore({ ...PROPS, status: "paused", updatedAt: now }),
		);
		expect(paused.pause(new Date())).toBe(paused);
		expect(paused.resume(now)).toStrictEqual(ShortLink.restore({ ...PROPS, updatedAt: now }));
		expect(active.resume(new Date())).toBe(active);
	});

	it("blocks a link from now, checked now, and a blocked link stays blocked when paused or resumed", () => {
		const now = new Date(CREATED_AT.getTime() + 1000);
		const active = ShortLink.restore(PROPS);

		const blocked = active.block(now);

		expect(blocked).toMatchObject({
			...PROPS,
			status: "blocked",
			updatedAt: now,
			checkedAt: now,
		});
		expect(blocked.pause(new Date())).toBe(blocked);
		expect(blocked.resume(new Date())).toBe(blocked);
		expect(ShortLink.restore({ ...PROPS, status: "paused" }).block(now).status).toBe("blocked");
		expect(active.status).toBe("active");
	});

	it("unblocks a blocked link from now, and leaves any other as it is", () => {
		const now = new Date(CREATED_AT.getTime() + 1000);
		const blocked = ShortLink.restore(PROPS).block(CREATED_AT);

		expect(blocked.unblock(now)).toMatchObject({ status: "active", updatedAt: now });
		const paused = ShortLink.restore({ ...PROPS, status: "paused" });
		expect(paused.unblock(now)).toBe(paused);
	});

	it("is frozen, campaign included, so nothing can change it in place", () => {
		const link = ShortLink.restore(PROPS);

		expect(Object.isFrozen(link)).toBe(true);
		expect(Object.isFrozen(link.campaign)).toBe(true);
	});
});

describe("parseShortLinkTitle", () => {
	it("trims a title, and an empty or missing one means none", () => {
		expect(parseShortLinkTitle(" Gabonak ")).toStrictEqual({
			status: "valid",
			title: "Gabonak",
		});
		expect(parseShortLinkTitle("   ")).toStrictEqual({ status: "valid", title: undefined });
		expect(parseShortLinkTitle()).toStrictEqual({ status: "valid", title: undefined });
	});

	it("accepts 100 characters and refuses more", () => {
		const longest = "a".repeat(100);

		expect(parseShortLinkTitle(longest)).toStrictEqual({ status: "valid", title: longest });
		expect(parseShortLinkTitle(`${longest}a`)).toStrictEqual({
			status: "invalid",
			reason: "title-too-long",
		});
	});

	it("has no check date until it is checked, and creates a checked link at its creation", () => {
		const link = ShortLink.create({ ...NEW, now: CREATED_AT });

		expect(link.checkedAt).toBeUndefined();
		expect(
			ShortLink.create({ ...NEW, now: CREATED_AT, checked: true }).checkedAt,
		).toStrictEqual(CREATED_AT);
	});

	it("records a check as a new link, changing nothing else", () => {
		const link = ShortLink.create({ ...NEW, now: CREATED_AT });
		const later = new Date(CREATED_AT.getTime() + 1000);

		const checked = link.checked(later);

		expect(checked.checkedAt).toStrictEqual(later);
		expect(checked).toMatchObject({ ...PROPS, checkedAt: later });
		expect(link.checkedAt).toBeUndefined();
	});
});
