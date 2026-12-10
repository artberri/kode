import { describe, expect, it } from "vitest";

import { reportHandler } from "../../__testing__/report-handler";

const NOW = new Date("2026-12-10T10:00:00.000Z");

describe("the report form's handler", () => {
	it("thanks the reporter of an existing link and stores the report", async () => {
		const { post, reports } = await reportHandler(NOW);

		expect(
			await post({ reason: "malware", description: "Birus bat deskargatzen du" }),
		).toStrictEqual({
			status: "reported",
			address: "kode.eus/k/gure-denda",
			reason: "malware",
			description: "Birus bat deskargatzen du",
		});

		expect(reports.all).toHaveLength(1);
	});

	it("gives the same thanks for a code that doesn't exist, and stores nothing", async () => {
		const { post, reports } = await reportHandler(NOW);

		expect(await post({ address: "kode.eus/k/ez-dago" })).toMatchObject({ status: "reported" });
		expect(reports.all).toStrictEqual([]);
	});

	it.each([
		["address", { address: "example.com" }, "invalid-address"],
		["reason", { reason: "beste-bat" }, "invalid-reason"],
		["description", { description: "a".repeat(1001) }, "description-too-long"],
	] as const)(
		"says what is wrong with the %s and keeps what was typed",
		async (_, typed, status) => {
			const { post, reports } = await reportHandler(NOW);

			expect(await post(typed)).toMatchObject({ status, ...typed });
			expect(reports.all).toStrictEqual([]);
		},
	);

	it("shows the bot check's failure, and stores nothing, when the token fails", async () => {
		const { post, reports } = await reportHandler(NOW);

		expect(await post({ botToken: "" })).toMatchObject({ status: "bot-check-failed" });
		expect(reports.all).toStrictEqual([]);
	});

	it("shows the rate limit over 5 reports a minute from one IP, and stores nothing more", async () => {
		const { post, reports } = await reportHandler(NOW);
		for (let sent = 0; sent < 5; sent += 1) {
			// oxlint-disable-next-line no-await-in-loop -- one after the other, as a person sends them
			await post();
		}

		expect(await post()).toMatchObject({ status: "rate-limited" });

		expect(reports.all).toHaveLength(5);
	});

	it("hands the use case the IP Cloudflare gives, and the bot check too", async () => {
		const { post, botCheck } = await reportHandler(NOW);

		await post({ ip: "198.51.100.4" });

		expect(botCheck.checked).toStrictEqual([
			{ token: "passing-bot-token", ip: "198.51.100.4" },
		]);
	});

	it.each([
		["another site", { origin: "https://evil.example" }],
		["a different host", { host: "app.kode.eus" }],
	])("refuses a post from %s before checking anything", async (_, from) => {
		const { post, reports, botCheck } = await reportHandler(NOW);

		expect(await post(from)).toMatchObject({ status: "refused" });

		expect(reports.all).toStrictEqual([]);
		expect(botCheck.checked).toStrictEqual([]);
	});
});
