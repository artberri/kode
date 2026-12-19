import { describe, expect, it } from "vitest";

import { DAILY_LINK_LIMIT, TOTAL_LINK_LIMIT } from "../../../domain/limits";
import { shortLinkDependencies } from "../../__testing__/dependencies";
import { newShortLink, shortLinkCode } from "../../__testing__/fixtures";
import { shortLinkUseCases } from "../../__testing__/use-cases";
import {
	BACK_FIELD,
	handlePaste,
	handlePause,
	handleResume,
	LINK_CODE_FIELD,
	PASTE_FIELD,
	type ShortLinkRequest,
} from "../link-list-handlers";

const NOW = new Date("2026-12-11T10:00:00.000Z");
const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";
const OTHER_ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000bb";
const APP_HOST = "app.kode.eus";

interface From {
	readonly origin?: string | null;
	readonly host?: string | null;
}

/** The request as the app host's Server Action sees it: the account and the post's headers. */
function request({ origin = `https://${APP_HOST}`, host = APP_HOST }: From = {}): ShortLinkRequest {
	const values: Readonly<Record<string, string | null>> = { origin, host };
	return {
		accountId: ACCOUNT_ID,
		headers: { get: (name: string) => values[name.toLowerCase()] ?? null },
		appHost: APP_HOST,
	};
}

function form(fields: Readonly<Record<string, string>>): FormData {
	const data = new FormData();
	for (const [name, value] of Object.entries(fields)) {
		data.set(name, value);
	}
	return data;
}

function setup() {
	const dependencies = shortLinkDependencies(NOW);
	const useCases = shortLinkUseCases(dependencies);
	const paste = async (destination: string, from?: From) =>
		await handlePaste(
			useCases.createShortLink,
			form({ [PASTE_FIELD]: destination }),
			request(from),
		);
	const pause = async (code: string, from?: From, back?: string) =>
		await handlePause(
			useCases.pauseShortLink,
			form({
				[LINK_CODE_FIELD]: code,
				...(back === undefined ? {} : { [BACK_FIELD]: back }),
			}),
			request(from),
		);
	const resume = async (code: string, from?: From, back?: string) =>
		await handleResume(
			useCases.resumeShortLink,
			form({
				[LINK_CODE_FIELD]: code,
				...(back === undefined ? {} : { [BACK_FIELD]: back }),
			}),
			request(from),
		);
	const statusOf = async (code: string) => {
		const result = await useCases.getShortLink.execute({ accountId: ACCOUNT_ID, code });
		return result.status === "found" ? result.link.status : result.status;
	};
	const createFor = async (accountId: string, code: string) => {
		await useCases.createShortLink.execute({ accountId, destination: "example.com", code });
	};
	return { ...dependencies, paste, pause, resume, statusOf, createFor };
}

describe("the links list's handlers", () => {
	describe("pasting a destination", () => {
		it("creates the account's link under a random code and opens its page", async () => {
			const { paste, links, random } = setup();
			random.willDraw("abc234");

			const answer = await paste("  www.adibidea.eus/kontzertuak ");

			const [link] = links.all;
			expect(link?.accountId).toBe(ACCOUNT_ID);
			expect(link?.destination).toBe("https://www.adibidea.eus/kontzertuak");
			expect(answer).toStrictEqual({
				status: "created",
				redirectTo: "/laburdurak/abc234?sortuta=1",
			});
		});

		it.each([
			["invalid-destination", "ez da helbide bat"],
			["unsupported-scheme", "ftp://example.com/fitxategia"],
			["loop", "https://kode.eus/k/abc234"],
			["too-long", `https://example.com/${"a".repeat(2048)}`],
		])("says the destination is %s and keeps what was typed", async (status, destination) => {
			const { paste, links } = setup();

			expect(await paste(destination)).toStrictEqual({ status, destination });
			expect(links.all).toStrictEqual([]);
		});

		it("says the daily limit was reached, keeping what was typed", async () => {
			const { paste, links, creations } = setup();
			for (let index = 0; index < DAILY_LINK_LIMIT; index += 1) {
				// oxlint-disable-next-line no-await-in-loop -- noted one after the other
				await creations.record(ACCOUNT_ID, NOW);
			}

			expect(await paste("example.com/azoka")).toStrictEqual({
				status: "daily-limit",
				destination: "example.com/azoka",
			});
			expect(links.all).toStrictEqual([]);
		});

		it("says the total limit was reached, keeping what was typed", async () => {
			const { paste, links } = setup();
			for (let index = 0; index < TOTAL_LINK_LIMIT; index += 1) {
				// oxlint-disable-next-line no-await-in-loop -- saved one after the other
				await links.save(
					newShortLink({ accountId: ACCOUNT_ID, code: `link-${index}`, now: NOW }),
				);
			}

			expect(await paste("example.com/azoka")).toStrictEqual({
				status: "total-limit",
				destination: "example.com/azoka",
			});
		});

		it.each([
			["another site", { origin: "https://evil.example" }],
			["no Origin", { origin: null }],
			["the site's host", { origin: "https://kode.eus", host: "kode.eus" }],
		])("refuses a post from %s, and creates nothing", async (_, from) => {
			const { paste, links } = setup();

			expect(await paste("example.com", from)).toStrictEqual({
				status: "refused",
				destination: "example.com",
			});
			expect(links.all).toStrictEqual([]);
		});
	});

	describe("pausing and resuming from the list", () => {
		it("pauses the account's link and goes back to the list", async () => {
			const { createFor, pause, statusOf } = setup();
			await createFor(ACCOUNT_ID, "gure-denda");

			expect(await pause("gure-denda")).toStrictEqual({
				status: "paused",
				redirectTo: "/laburdurak",
			});
			expect(await statusOf("gure-denda")).toBe("paused");
		});

		it("resumes the account's paused link and goes back to the list", async () => {
			const { createFor, pause, resume, statusOf } = setup();
			await createFor(ACCOUNT_ID, "gure-denda");
			await pause("gure-denda");

			expect(await resume("gure-denda")).toStrictEqual({
				status: "resumed",
				redirectTo: "/laburdurak",
			});
			expect(await statusOf("gure-denda")).toBe("active");
		});

		it("goes back to the link's page when it was paused or resumed there", async () => {
			const { createFor, pause, resume } = setup();
			await createFor(ACCOUNT_ID, "gure-denda");

			expect(await pause("gure-denda", undefined, "link")).toStrictEqual({
				status: "paused",
				redirectTo: "/laburdurak/gure-denda",
			});
			expect(await resume("gure-denda", undefined, "link")).toStrictEqual({
				status: "resumed",
				redirectTo: "/laburdurak/gure-denda",
			});
		});

		it("goes back to the list, changing nothing, for another account's link or an unknown code", async () => {
			const { createFor, pause, directory } = setup();
			await createFor(OTHER_ACCOUNT_ID, "bestearena");
			const before = await directory.get(shortLinkCode("bestearena"));

			expect(await pause("bestearena")).toStrictEqual({
				status: "not-found",
				redirectTo: "/laburdurak",
			});
			expect(await pause("ez-dago")).toMatchObject({ status: "not-found" });
			expect(await directory.get(shortLinkCode("bestearena"))).toStrictEqual(before);
		});

		it("refuses a post from another site, and changes nothing", async () => {
			const { createFor, pause, resume, statusOf } = setup();
			await createFor(ACCOUNT_ID, "gure-denda");

			expect(await pause("gure-denda", { origin: "https://evil.example" })).toStrictEqual({
				status: "refused",
			});
			expect(await statusOf("gure-denda")).toBe("active");

			await pause("gure-denda");
			expect(await resume("gure-denda", { origin: "https://evil.example" })).toStrictEqual({
				status: "refused",
			});
			expect(await statusOf("gure-denda")).toBe("paused");
		});
	});
});
