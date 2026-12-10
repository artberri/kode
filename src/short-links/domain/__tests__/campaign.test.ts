import { describe, expect, it } from "vitest";

import { type Campaign, destinationWithCampaign, NO_CAMPAIGN, parseCampaign } from "../campaign";
import { type Destination, parseDestination } from "../destination";

function destination(input: string): Destination {
	const parsed = parseDestination(input);
	if (parsed.status !== "valid") {
		throw new Error(`${input} is not a destination`);
	}
	return parsed.destination;
}

function campaign(fields: Parameters<typeof parseCampaign>[0]): Campaign {
	const parsed = parseCampaign(fields);
	if (parsed.status !== "valid") {
		throw new Error("not a campaign");
	}
	return parsed.campaign;
}

describe("parseCampaign", () => {
	it("trims each field, and an empty or missing one means none", () => {
		expect(
			parseCampaign({ source: " newsletter ", medium: "   ", campaign: "" }),
		).toStrictEqual({
			status: "valid",
			campaign: { source: "newsletter", medium: undefined, campaign: undefined },
		});
		expect(parseCampaign({})).toStrictEqual({ status: "valid", campaign: NO_CAMPAIGN });
	});

	it("accepts 100 characters in a field and refuses more, naming the field", () => {
		const longest = "a".repeat(100);

		expect(
			parseCampaign({ source: longest, medium: longest, campaign: longest }),
		).toMatchObject({
			status: "valid",
		});
		expect(parseCampaign({ source: `${longest}a` })).toStrictEqual({
			status: "invalid",
			field: "source",
			reason: "campaign-too-long",
		});
		expect(parseCampaign({ medium: `${longest}a` })).toStrictEqual({
			status: "invalid",
			field: "medium",
			reason: "campaign-too-long",
		});
		expect(parseCampaign({ campaign: `  ${longest}a ` })).toStrictEqual({
			status: "invalid",
			field: "campaign",
			reason: "campaign-too-long",
		});
	});

	it("is frozen", () => {
		expect(Object.isFrozen(campaign({ source: "a" }))).toBe(true);
	});
});

describe("destinationWithCampaign", () => {
	const ALL = { source: "newsletter", medium: "email", campaign: "gabonak" };

	it.each([
		["https://example.com/", {}, "https://example.com/"],
		[
			"https://example.com/",
			ALL,
			"https://example.com/?utm_source=newsletter&utm_medium=email&utm_campaign=gabonak",
		],
		[
			"https://example.com/a?b=2&a=1#top",
			ALL,
			"https://example.com/a?b=2&a=1&utm_source=newsletter&utm_medium=email&utm_campaign=gabonak#top",
		],
		[
			"https://example.com/?utm_source=old&x=1&utm_source=older&utm_medium=keep",
			{ source: "new" },
			"https://example.com/?x=1&utm_medium=keep&utm_source=new",
		],
		[
			"https://example.com/?q=a%20b&r=a+b&s=%2C,&empty&=v",
			{ campaign: "x" },
			"https://example.com/?q=a%20b&r=a+b&s=%2C,&empty&=v&utm_campaign=x",
		],
		[
			"https://example.com/?utm_%73ource=old",
			{ source: "new" },
			"https://example.com/?utm_source=new",
		],
		[
			"https://example.com/#frag",
			{ source: "Gabonak 2026 & urte berria" },
			"https://example.com/?utm_source=Gabonak%202026%20%26%20urte%20berria#frag",
		],
	])("adds to %s the campaign %j: %s", (input, fields, expected) => {
		expect(destinationWithCampaign(destination(input), campaign(fields))).toBe(expected);
	});
});
