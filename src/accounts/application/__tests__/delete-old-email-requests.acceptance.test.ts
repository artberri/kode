import { describe, expect, it } from "vitest";

import { signInDependencies } from "../../infrastructure/__testing__/dependencies";
import { DeleteOldEmailRequests } from "../delete-old-email-requests";

const NOW = new Date("2026-12-02T03:00:00Z");
const HOUR_MS = 60 * 60 * 1000;

function hoursAgo(hours: number): Date {
	return new Date(NOW.getTime() - hours * HOUR_MS);
}

async function setup() {
	const dependencies = signInDependencies(NOW);
	await dependencies.requestLog.record("a".repeat(64), hoursAgo(25));
	await dependencies.requestLog.record("a".repeat(64), hoursAgo(24));
	await dependencies.requestLog.record("b".repeat(64), hoursAgo(23));
	const command = new DeleteOldEmailRequests(
		dependencies.requestLog,
		dependencies.clock,
		dependencies.logger,
	);
	return { ...dependencies, command };
}

describe("deleteOldEmailRequests", () => {
	it("deletes the requests made a day ago or earlier, which no limit counts any more, and keeps the newer", async () => {
		const { requestLog, command } = await setup();

		expect(await command.execute()).toStrictEqual({ status: "deleted", count: 2 });

		expect(requestLog.all).toStrictEqual([
			{ addressKey: "b".repeat(64), requestedAt: hoursAgo(23) },
		]);
	});

	it("logs one line with how many it deleted", async () => {
		const { logger, command } = await setup();

		await command.execute();

		expect(logger.entries).toStrictEqual([
			{
				event: "accounts.delete_old_email_requests",
				outcome: "deleted",
				durationMs: 0,
				count: 2,
			},
		]);
	});
});
