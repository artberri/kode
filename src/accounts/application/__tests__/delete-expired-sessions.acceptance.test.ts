import { describe, expect, it } from "vitest";

import { uuidv7 } from "@/shared/db/uuidv7";

import { Session, SESSION_IDLE_MS } from "../../domain/session";
import { signInDependencies } from "../../infrastructure/__testing__/dependencies";
import { DeleteExpiredSessions } from "../delete-expired-sessions";

const NOW = new Date("2026-12-02T03:00:00Z");

/** A session that expires `offsetMs` after the job runs: negative is already expired. */
function sessionExpiring(offsetMs: number, idHash: string): Session {
	return Session.create({
		id: uuidv7(),
		idHash,
		accountId: uuidv7(),
		now: new Date(NOW.getTime() + offsetMs - SESSION_IDLE_MS),
	});
}

async function setup() {
	const dependencies = signInDependencies(NOW);
	const live = sessionExpiring(1, "a".repeat(64));
	const expired = sessionExpiring(-1, "b".repeat(64));
	await dependencies.sessions.save(live);
	await dependencies.sessions.save(expired);
	const command = new DeleteExpiredSessions(
		dependencies.sessions,
		dependencies.clock,
		dependencies.logger,
	);
	return { ...dependencies, live, command };
}

describe("deleteExpiredSessions", () => {
	it("deletes the sessions past their expiry, and keeps the live ones", async () => {
		const { sessions, live, command } = await setup();

		expect(await command.execute()).toStrictEqual({ status: "deleted", count: 1 });

		expect(sessions.all).toStrictEqual([live]);
	});

	it("logs one line with how many it deleted", async () => {
		const { logger, command } = await setup();

		await command.execute();

		expect(logger.entries).toStrictEqual([
			{
				event: "accounts.delete_expired_sessions",
				outcome: "deleted",
				durationMs: 0,
				count: 1,
			},
		]);
	});
});
