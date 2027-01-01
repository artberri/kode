import { describe, expect, it } from "vitest";

import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import { InMemoryDailySaltStore } from "../../infrastructure/__testing__/in-memory-daily-salt-store";
import { InMemoryHitRecorder } from "../../infrastructure/__testing__/in-memory-hit-recorder";
import { RecordHit, type RecordHitInput } from "../record-hit";

const IPHONE =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";

const VISIT: RecordHitInput = {
	kind: "click",
	shortLinkId: "0193a1b2-0000-7000-8000-000000000001",
	url: "https://kode.eus/k/abc234?UTM_source=x&utm_source=Newsletter&utm_medium=Email",
	ipAddress: "203.0.113.7",
	userAgent: IPHONE,
	acceptLanguage: "eu-ES,eu;q=0.9,es;q=0.8",
	referer: "https://WWW.Example.com/private/path?secret=1",
	country: "ES",
	regionCode: "PV",
};

function setup() {
	const recorder = new InMemoryHitRecorder();
	const logger = new InMemoryLogger();
	const salts = new InMemoryDailySaltStore();
	const clock = new FixedClock(new Date("2027-01-01T10:00:00Z"));
	const recordHit = new RecordHit(recorder, salts, clock, logger);
	return {
		recorder,
		logger,
		salts,
		clock,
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
				visitor: "",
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

	describe("the daily visitor hash", () => {
		it("gives the same hash to the same IP address and user agent on one link in one day", async () => {
			const { recorder, salts, record } = setup();
			await salts.ensure("2027-01-01");

			await record();
			await record({ acceptLanguage: "es" });

			const [first, second] = recorder.hits;
			expect(first?.visitor).toMatch(/^[0-9a-f]{32}$/u);
			expect(second?.visitor).toBe(first?.visitor);
		});

		it("gives another hash to another IP address, user agent or link", async () => {
			const { recorder, salts, record } = setup();
			await salts.ensure("2027-01-01");

			await record();
			await record({ ipAddress: "203.0.113.8" });
			await record({ userAgent: "Other/1.0" });
			await record({ shortLinkId: "0193a1b2-0000-7000-8000-000000000002" });

			expect(new Set(recorder.hits.map((hit) => hit.visitor)).size).toBe(4);
		});

		it("gives another hash the next day", async () => {
			const { recorder, salts, clock, record } = setup();
			await salts.ensure("2027-01-01");
			await salts.ensure("2027-01-02");

			await record();
			clock.advance(24 * 60 * 60 * 1000);
			await record();

			const [today, tomorrow] = recorder.hits;
			expect(today?.visitor).not.toBe("");
			expect(tomorrow?.visitor).not.toBe("");
			expect(tomorrow?.visitor).not.toBe(today?.visitor);
		});

		it("records the hit without a hash when the day has no salt", async () => {
			const { recorder, record } = setup();

			await record();

			expect(recorder.hits).toHaveLength(1);
			expect(recorder.hits[0]?.visitor).toBe("");
		});

		it("records the hit without a hash when the request has no IP address or the salt can't be read", async () => {
			const { recorder, salts, record } = setup();
			await salts.ensure("2027-01-01");

			await record({ ipAddress: null });
			salts.failWith = new Error("kv unavailable");
			await record();

			expect(recorder.hits.map((hit) => hit.visitor)).toStrictEqual(["", ""]);
		});

		it("keeps neither the IP address nor the user agent in the hit", async () => {
			const { recorder, salts, record } = setup();
			await salts.ensure("2027-01-01");

			await record();

			const kept = JSON.stringify(recorder.hits);
			expect(kept).not.toContain("203.0.113.7");
			expect(kept).not.toContain("Mozilla");
		});
	});
});
