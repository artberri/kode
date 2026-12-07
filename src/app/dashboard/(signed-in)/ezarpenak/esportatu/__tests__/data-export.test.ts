import { describe, expect, it } from "vitest";

import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";

import { assembleExport, type ExportPart, exportFileName, handleExport } from "../data-export";

const NOW = new Date("2026-12-07T10:00:00.000Z");
const ACCOUNT_ID = "0193a1b2-0000-7000-8000-000000000001";
const SESSION = {
	accountId: ACCOUNT_ID,
	email: "ane@kode.eus",
	accountCreatedAt: NOW,
	signedInAt: NOW,
};

/** A session lookup that knows one cookie, as `CurrentSession` does. */
const currentSession = {
	execute: async (sessionId: string) =>
		await Promise.resolve(sessionId === "ane-cookie" ? SESSION : undefined),
};

/** A cookie jar holding a session cookie, or none: it answers every name alike. */
function cookies(sessionId?: string) {
	return { get: () => sessionId };
}

/** A part that gives `data`, and notes each account it was asked for. */
function partGiving(data: Record<string, unknown>, asked: string[]): ExportPart {
	return async (accountId) => {
		asked.push(accountId);
		return await Promise.resolve(data);
	};
}

describe("assembleExport", () => {
	it("puts when it was exported first, then each slice's part, for the account asked", async () => {
		const asked: string[] = [];

		const assembled = await assembleExport(ACCOUNT_ID, NOW, [
			partGiving({ account: { email: "ane@kode.eus" }, sessions: [] }, asked),
			partGiving({ shortLinks: [] }, asked),
		]);

		expect(assembled).toStrictEqual({
			exportedAt: NOW,
			account: { email: "ane@kode.eus" },
			sessions: [],
			shortLinks: [],
		});
		expect(Object.keys(assembled)).toEqual(["exportedAt", "account", "sessions", "shortLinks"]);
		expect(asked).toEqual([ACCOUNT_ID, ACCOUNT_ID]);
	});

	it("refuses two parts that hold the same key, so neither hides the other", async () => {
		const part = partGiving({ account: {} }, []);

		await expect(assembleExport(ACCOUNT_ID, NOW, [part, part])).rejects.toThrow("account");
	});
});

describe("exportFileName", () => {
	it("names the file for the day it was exported, in the Basque Country", () => {
		expect(exportFileName(NOW)).toBe("kode-datuak-2026-12-07.json");
		expect(exportFileName(new Date("2026-12-07T23:30:00.000Z"))).toBe(
			"kode-datuak-2026-12-08.json",
		);
	});
});

describe("handleExport", () => {
	const parts: readonly ExportPart[] = [
		async (accountId) => await Promise.resolve({ account: { id: accountId } }),
	];

	it("downloads the signed-in account's data as a JSON attachment nobody caches", async () => {
		const response = await handleExport(
			currentSession,
			cookies("ane-cookie"),
			new FixedClock(NOW),
			parts,
		);

		expect(response.status).toBe(200);
		expect(response.headers.get("Content-Type")).toBe("application/json; charset=utf-8");
		expect(response.headers.get("Content-Disposition")).toBe(
			'attachment; filename="kode-datuak-2026-12-07.json"',
		);
		expect(response.headers.get("Cache-Control")).toBe("no-store");
		expect(await response.json()).toStrictEqual({
			exportedAt: NOW.toISOString(),
			account: { id: ACCOUNT_ID },
		});
	});

	it.each([
		{ name: "no session cookie", sessionId: undefined },
		{ name: "a session that isn't live", sessionId: "stale-cookie" },
	])("sends a browser with $name to sign in, with no data", async ({ sessionId }) => {
		const asked: string[] = [];
		const response = await handleExport(
			currentSession,
			cookies(sessionId),
			new FixedClock(NOW),
			[partGiving({}, asked)],
		);

		expect(response.status).toBe(303);
		expect(response.headers.get("Location")).toBe("/hasi-saioa");
		expect(await response.text()).toBe("");
		expect(asked).toEqual([]);
	});
});
