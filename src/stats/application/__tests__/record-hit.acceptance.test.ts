import { describe, expect, it } from "vitest";

import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import { InMemoryHitRecorder } from "../../infrastructure/__testing__/in-memory-hit-recorder";
import { RecordHit, type RecordHitInput } from "../record-hit";

const IPHONE =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";

const VISIT: RecordHitInput = {
	kind: "click",
	shortLinkId: "0193a1b2-0000-7000-8000-000000000001",
	url: "https://kode.eus/k/abc234?UTM_source=x&utm_source=Newsletter&utm_medium=Email",
	userAgent: IPHONE,
	acceptLanguage: "eu-ES,eu;q=0.9,es;q=0.8",
	referer: "https://WWW.Example.com/private/path?secret=1",
	country: "ES",
	regionCode: "PV",
};

function setup() {
	const recorder = new InMemoryHitRecorder();
	const logger = new InMemoryLogger();
	const recordHit = new RecordHit(
		recorder,
		new FixedClock(new Date("2027-01-01T10:00:00Z")),
		logger,
	);
	return {
		recorder,
		logger,
		record: async (input: Partial<RecordHitInput> = {}) =>
			await recordHit.execute({ ...VISIT, ...input }),
	};
}

describe("recordHit", () => {
	it("records one hit with the fields of STATS_PRIVACY.md and nothing else", async () => {
		const { recorder, record } = setup();

		await record();

		expect(recorder.hits).toStrictEqual([
			{
				shortLinkId: VISIT.shortLinkId,
				kind: "click",
				country: "ES",
				region: "ES-PV",
				language: "eu",
				referrer: "example.com",
				campaign: { source: "newsletter", medium: "email", campaign: "" },
				userAgent: {
					device: "mobile",
					browser: "Safari",
					os: "iOS",
					inApp: "",
					bot: false,
				},
			},
		]);
	});

	it("logs the outcome only", async () => {
		const { logger, record } = setup();

		await record();

		expect(logger.entries).toStrictEqual([
			{ event: "stats.record_hit", outcome: "recorded", durationMs: 0 },
		]);
	});

	it("records a qr hit", async () => {
		const { recorder, record } = setup();

		await record({ kind: "qr" });

		expect(recorder.hits[0]?.kind).toBe("qr");
	});

	it("records no campaign for a visit without utm parameters", async () => {
		const { recorder, record } = setup();

		await record({ url: "https://kode.eus/k/abc234" });

		expect(recorder.hits[0]?.campaign).toStrictEqual({ source: "", medium: "", campaign: "" });
	});

	it("cuts the campaign and the referrer's host", async () => {
		const { recorder, record } = setup();

		await record({
			url: `https://kode.eus/k/abc234?utm_campaign=${"A".repeat(300)}`,
			referer: `https://${"a".repeat(200)}.com/`,
		});

		expect(recorder.hits[0]?.campaign.campaign).toBe("a".repeat(100));
		expect(recorder.hits[0]?.referrer).toBe("a".repeat(100));
	});

	it("records empty language, referrer and region when the request has none or they're malformed", async () => {
		const { recorder, record } = setup();

		await record({
			acceptLanguage: ";;;,",
			referer: "not a url",
			country: "ES",
			regionCode: undefined,
		});
		await record({ acceptLanguage: null, referer: null, country: undefined, regionCode: "PV" });

		for (const hit of recorder.hits) {
			expect([hit.language, hit.referrer, hit.region]).toStrictEqual(["", "", ""]);
		}
	});

	it("flags a link-preview fetcher and a request with no user agent as bots", async () => {
		const { recorder, record } = setup();

		await record({ userAgent: "WhatsApp/2.23.20 A" });
		await record({ userAgent: null });
		await record({ userAgent: "Googlebot/2.1 (+http://www.google.com/bot.html)" });

		expect(recorder.hits.map((hit) => hit.userAgent.bot)).toStrictEqual([true, true, true]);
	});

	it("takes an in-app browser for a person", async () => {
		const { recorder, record } = setup();

		await record({
			userAgent:
				"Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 320.0.0.12.109",
		});

		expect(recorder.hits[0]?.userAgent).toMatchObject({ inApp: "instagram", bot: false });
	});
});
