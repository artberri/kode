import { describe, expect, it } from "vitest";

import { formatLogLine } from "./log";
import { contextAccountId, runWithContext, setContextAccountId } from "./request-context";

const ACCOUNT_A = "0193a1b2-0000-7000-8000-00000000000a";
const ACCOUNT_B = "0193a1b2-0000-7000-8000-00000000000b";

function parseLine(line: string): Record<string, unknown> {
	const value: unknown = JSON.parse(line);
	if (typeof value !== "object" || value === null) {
		throw new Error("a log line is a JSON object");
	}
	return Object.fromEntries(Object.entries(value));
}

function accountIdOfLine(): unknown {
	return parseLine(formatLogLine({ event: "test.line" }))["accountId"];
}

async function nextTurn(): Promise<void> {
	await new Promise((resolve) => {
		setTimeout(resolve, 1);
	});
}

describe("request context", () => {
	it("gives the lines inside a signed-in context the account's id", async () => {
		const accountId = await runWithContext(async () => {
			setContextAccountId(ACCOUNT_A);
			await nextTurn();
			return accountIdOfLine();
		});

		expect(accountId).toBe(ACCOUNT_A);
	});

	it("gives lines outside any context, and in a signed-out one, no account id", () => {
		expect(accountIdOfLine()).toBeUndefined();
		expect(runWithContext(accountIdOfLine)).toBeUndefined();
	});

	it("never mixes two contexts running at once", async () => {
		const seen = await Promise.all([
			runWithContext(async () => {
				setContextAccountId(ACCOUNT_A);
				await nextTurn();
				await nextTurn();
				return accountIdOfLine();
			}),
			runWithContext(async () => {
				await nextTurn();
				setContextAccountId(ACCOUNT_B);
				await nextTurn();
				return accountIdOfLine();
			}),
			runWithContext(async () => {
				await nextTurn();
				return accountIdOfLine();
			}),
		]);

		expect(seen).toStrictEqual([ACCOUNT_A, ACCOUNT_B, undefined]);
	});

	it("ends with its run: the account's id doesn't leak to what comes after", () => {
		runWithContext(() => {
			setContextAccountId(ACCOUNT_A);
		});

		expect(contextAccountId()).toBeUndefined();
	});

	it("refuses an account id set outside a context, so it can't be silently dropped", () => {
		expect(() => {
			setContextAccountId(ACCOUNT_A);
		}).toThrow("outside a request context");
	});
});
