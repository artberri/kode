import { describe, expect, it } from "vitest";

import { formatLogLine } from "./log";
import { runWithContext, setContextAccountId } from "./request-context";

function parseLine(line: string): Record<string, unknown> {
	const value: unknown = JSON.parse(line);
	if (typeof value !== "object" || value === null) {
		throw new Error("a log line is a JSON object");
	}
	return Object.fromEntries(Object.entries(value));
}

describe("formatLogLine", () => {
	it("writes one JSON line holding the entry's fields", () => {
		const line = formatLogLine({
			event: "accounts.request_sign_in",
			outcome: "sent",
			durationMs: 12,
		});

		expect(line).not.toContain("\n");
		expect(JSON.parse(line)).toStrictEqual({
			event: "accounts.request_sign_in",
			outcome: "sent",
			durationMs: 12,
		});
	});

	it("knows only the closed list of fields, so personal data has nowhere to go", () => {
		const line = formatLogLine({
			event: "accounts.complete_challenge_by_code",
			outcome: "failed",
			durationMs: 3,
			reason: "wrong-code",
			code: "E_RATE",
			count: 2,
			// @ts-expect-error -- an entry has no free-form field: an email can't be logged
			email: "someone@example.com",
		});

		expect(Object.keys(parseLine(line)).toSorted()).toStrictEqual([
			"code",
			"count",
			"durationMs",
			"event",
			"outcome",
			"reason",
		]);
		expect(line).not.toContain("someone@example.com");
	});

	it("adds the account's id from the request context", () => {
		const line = runWithContext(() => {
			setContextAccountId("0193a1b2-0000-7000-8000-000000000001");
			return formatLogLine({ event: "accounts.sign_out", outcome: "signed-out" });
		});

		expect(JSON.parse(line)).toStrictEqual({
			event: "accounts.sign_out",
			outcome: "signed-out",
			accountId: "0193a1b2-0000-7000-8000-000000000001",
		});
	});
});
