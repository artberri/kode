import { drizzle } from "drizzle-orm/d1";
import { migrate } from "drizzle-orm/d1/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestHarness, type TestHarness } from "wrangler";

import { Account } from "@/accounts/domain/account";
import { EmailChallenge } from "@/accounts/domain/email-challenge";
import { Session, SESSION_IDLE_MS } from "@/accounts/domain/session";
import { emailAddress } from "@/accounts/infrastructure/__testing__/helpers";
import {
	d1Repositories,
	type Repositories,
} from "@/accounts/infrastructure/__testing__/repository-backends";
import { uuidv7 } from "@/shared/db/uuidv7";

// The jobs Worker as it deploys, from wrangler.jobs.jsonc, on workerd with a local D1: its cron
// deletes the old rows and keeps the live ones (docs/decisions/0024-jobs-worker.md).

const HOUR_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

/** A challenge made `hoursAgo` hours before `now`. */
function challengeMade(now: number, hoursAgo: number, address: string): EmailChallenge {
	return EmailChallenge.create({
		id: uuidv7(),
		purpose: "sign-up",
		accountId: null,
		email: emailAddress(address),
		tokenHash: address.padEnd(64, "0"),
		codeHmac: "c".repeat(64),
		now: new Date(now - hoursAgo * HOUR_MS),
	});
}

/** A session that expires `offsetMs` after `now`: negative is already expired. */
function sessionExpiring(now: number, offsetMs: number, accountId: string, idHash: string) {
	return Session.create({
		id: uuidv7(),
		idHash,
		accountId,
		now: new Date(now + offsetMs - SESSION_IDLE_MS),
	});
}

/** The message of each runtime log line the harness captured. */
function messagesOf(logs: unknown): string[] {
	if (!Array.isArray(logs)) {
		return [];
	}
	return logs.flatMap((log: unknown) =>
		typeof log === "object" &&
		log !== null &&
		"message" in log &&
		typeof log.message === "string"
			? [log.message]
			: [],
	);
}

describe("the jobs Worker", () => {
	let server: TestHarness;
	let repositories: Repositories;

	beforeAll(async () => {
		server = createTestHarness({ workers: [{ configPath: "wrangler.jobs.jsonc" }] });
		await server.listen();
		const env = await server.getWorker<JobsEnv>().getEnv();
		await migrate(drizzle(env.DB), { migrationsFolder: "migrations" });
		repositories = d1Repositories(env.DB);
	}, 60_000);

	afterAll(async () => {
		await server.close();
	});

	it("deletes day-old challenges and expired sessions on its daily cron, and keeps the rest", async () => {
		const now = Date.now();
		const account = Account.create({ id: uuidv7(), email: emailAddress("ane@kode.eus") });
		await repositories.accounts.save(account);
		// Minutes either side, so the seconds the run takes can't move a row across the line.
		const recent = challengeMade(now, 23, "jon@kode.eus");
		const old = challengeMade(now, 25, "miren@kode.eus");
		const live = sessionExpiring(now, 10 * MINUTE_MS, account.id, "a".repeat(64));
		const expired = sessionExpiring(now, -10 * MINUTE_MS, account.id, "b".repeat(64));
		await Promise.all([
			...[recent, old].map(
				async (challenge) => await repositories.challenges.save(challenge),
			),
			...[live, expired].map(async (session) => await repositories.sessions.save(session)),
		]);
		server.clearLogs();

		// The harness's result and log types come from a package the linter's type checker can't
		// resolve, so they are read as `unknown` and matched by shape.
		const result: unknown = await server.getWorker().scheduled({ cron: "0 3 * * *" });

		expect(result).toMatchObject({ outcome: "ok" });
		expect(await repositories.challenges.findById(old.id)).toBeUndefined();
		expect(await repositories.challenges.findById(recent.id)).toEqual(recent);
		expect(await repositories.sessions.findByIdHash(expired.idHash)).toBeUndefined();
		expect(await repositories.sessions.findByIdHash(live.idHash)).toEqual(live);
		const events = messagesOf(server.getLogs()).filter((message) =>
			message.startsWith('{"event":"accounts.delete_expired_'),
		);
		expect(events).toHaveLength(2);
	});
});
