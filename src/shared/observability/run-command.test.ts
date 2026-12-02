import { describe, expect, it } from "vitest";

import type { LogEntry } from "./log";
import { formatLogLine } from "./log";
import { runWithContext, setContextAccountId } from "./request-context";
import { runCommand } from "./run-command";

function parseLine(line: string): Record<string, unknown> {
	const value: unknown = JSON.parse(line);
	if (typeof value !== "object" || value === null) {
		throw new Error("a log line is a JSON object");
	}
	return Object.fromEntries(Object.entries(value));
}

function recorder(): {
	readonly lines: Record<string, unknown>[];
	readonly log: (entry: LogEntry) => void;
} {
	const lines: Record<string, unknown>[] = [];
	return {
		lines,
		log: (entry) => {
			lines.push(parseLine(formatLogLine(entry)));
		},
	};
}

function clockAt(...times: number[]): () => number {
	const queue = [...times];
	return () => queue.shift() ?? Number.NaN;
}

describe("runCommand", () => {
	it("logs one line with the command's name, its outcome and how long it took", async () => {
		const { lines, log } = recorder();

		const result = await runCommand(
			"accounts.request_sign_in",
			async () => await Promise.resolve({ status: "sent", challengeId: "c1" } as const),
			{ log, now: clockAt(1_000, 1_042) },
		);

		expect(result).toStrictEqual({ status: "sent", challengeId: "c1" });
		expect(lines).toStrictEqual([
			{ event: "accounts.request_sign_in", outcome: "sent", durationMs: 42 },
		]);
	});

	it("logs a command that throws as an error, with the error's kind only, and rethrows it", async () => {
		const { lines, log } = recorder();
		const failure = new TypeError("someone@example.com is not here");

		await expect(
			runCommand(
				"accounts.sign_out",
				async () => {
					await Promise.resolve();
					throw failure;
				},
				{ log, now: clockAt(5, 9) },
			),
		).rejects.toBe(failure);
		expect(lines).toStrictEqual([
			{ event: "accounts.sign_out", outcome: "error", durationMs: 4, reason: "TypeError" },
		]);
	});

	it("keeps the request's account id when it runs inside a signed-in context", async () => {
		const { lines, log } = recorder();

		await runWithContext(async () => {
			setContextAccountId("0193a1b2-0000-7000-8000-000000000001");
			await runCommand(
				"accounts.sign_out",
				async () => await Promise.resolve({ status: "signed-out" }),
				{
					log,
					now: clockAt(0, 1),
				},
			);
		});

		expect(lines[0]?.["accountId"]).toBe("0193a1b2-0000-7000-8000-000000000001");
	});

	it("starts a context of its own outside a request, so a command can set the account's id", async () => {
		const { lines, log } = recorder();

		await runCommand(
			"accounts.complete_challenge_by_link",
			async () => {
				await Promise.resolve();
				setContextAccountId("0193a1b2-0000-7000-8000-000000000002");
				return { status: "signed-in" };
			},
			{ log, now: clockAt(0, 1) },
		);

		expect(lines[0]?.["accountId"]).toBe("0193a1b2-0000-7000-8000-000000000002");
	});
});
