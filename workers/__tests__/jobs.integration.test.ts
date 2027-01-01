// oxlint-disable import/max-dependencies -- it checks each slice's job
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestHarness, type TestHarness } from "wrangler";

import { EmailChallenge } from "@/accounts/domain/email-challenge";
import { Session, SESSION_IDLE_MS } from "@/accounts/domain/session";
import { emailAddress, newAccount } from "@/accounts/infrastructure/__testing__/helpers";
import {
	d1Repositories,
	type Repositories,
} from "@/accounts/infrastructure/__testing__/repository-backends";
import { LinkQrDesign } from "@/qr-code/domain/link-qr-design";
import { defaultDesign } from "@/qr-code/domain/qr-design";
import { D1LinkQrDesignRepository } from "@/qr-code/infrastructure/d1-link-qr-design-repository";
import { SystemClock } from "@/shared/building-blocks/infrastructure/system-clock";
import { applyMigrations } from "@/shared/db/__testing__";
import { uuidv7 } from "@/shared/db/uuidv7";
import { storeShortLink } from "@/short-links/infrastructure/__testing__/stored-short-links";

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
	let env: JobsEnv;

	beforeAll(async () => {
		server = createTestHarness({ workers: [{ configPath: "wrangler.jobs.jsonc" }] });
		await server.listen();
		env = await server.getWorker<JobsEnv>().getEnv();
		await applyMigrations(env.DB);
		repositories = d1Repositories(env.DB, new SystemClock());
	}, 60_000);

	afterAll(async () => {
		await server.close();
	});

	it("deletes day-old challenges and expired sessions on its daily cron, and keeps the rest", async () => {
		const now = Date.now();
		const account = newAccount(uuidv7(now), emailAddress("ane@kode.eus"), new Date(now));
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

	it("deletes the creation records over 24 hours old on its daily cron, and keeps the recent ones", async () => {
		const now = Date.now();
		const accountId = uuidv7(now);
		const record = async (createdAt: number) =>
			await env.DB.prepare(
				"INSERT INTO short_link_creations (id, account_id, created_at, updated_at) VALUES (?, ?, ?, ?)",
			)
				.bind(uuidv7(now), accountId, createdAt, now)
				.run();
		await record(now - 25 * HOUR_MS);
		await record(now - 23 * HOUR_MS);

		const result: unknown = await server.getWorker().scheduled({ cron: "0 3 * * *" });

		expect(result).toMatchObject({ outcome: "ok" });
		const rows = await env.DB.prepare(
			"SELECT created_at FROM short_link_creations WHERE account_id = ?",
		)
			.bind(accountId)
			.all();
		expect(rows.results).toEqual([{ created_at: now - 23 * HOUR_MS }]);
	});

	it("deletes the short links and redirect entries of accounts that are gone, and keeps the rest", async () => {
		const now = Date.now();
		const kept = newAccount(uuidv7(now), emailAddress("itziar@kode.eus"), new Date(now));
		await repositories.accounts.save(kept);
		const gone = uuidv7(now);
		await storeShortLink(env, { accountId: kept.id, code: "itziarrena" });
		await storeShortLink(env, { accountId: gone, code: "joanda" });

		const result: unknown = await server.getWorker().scheduled({ cron: "0 3 * * *" });

		expect(result).toMatchObject({ outcome: "ok" });
		const rows = await env.DB.prepare("SELECT code FROM short_links").all();
		expect(rows.results).toEqual([{ code: "itziarrena" }]);
		expect(await env.LINKS.get("joanda")).toBeNull();
		expect(await env.LINKS.get("itziarrena")).not.toBeNull();
	});

	it("makes the daily salts of today and tomorrow, and the same ones on a second run", async () => {
		const now = Date.now();
		const day = (offset: number) =>
			new Date(now + offset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
		const keys = [`stats-salt:${day(0)}`, `stats-salt:${day(1)}`];

		await server.getWorker().scheduled({ cron: "0 3 * * *" });
		const first = await Promise.all(keys.map(async (key) => await env.LINKS.get(key)));
		await server.getWorker().scheduled({ cron: "0 3 * * *" });
		const second = await Promise.all(keys.map(async (key) => await env.LINKS.get(key)));

		for (const salt of first) {
			expect(salt).toMatch(/^[0-9a-f]{64}$/u);
		}
		expect(second).toStrictEqual(first);
	});

	it("deletes the saved QR designs of accounts that are gone, and keeps the rest", async () => {
		const now = Date.now();
		const kept = newAccount(uuidv7(now), emailAddress("nerea@kode.eus"), new Date(now));
		await repositories.accounts.save(kept);
		const gone = uuidv7(now);
		const designs = new D1LinkQrDesignRepository(env.DB);
		for (const [accountId, code] of [
			[kept.id, "nererena"],
			[gone, "joandakoa"],
		] as const) {
			// oxlint-disable-next-line no-await-in-loop -- saved one after the other
			await designs.save(
				LinkQrDesign.create({
					id: uuidv7(now),
					accountId,
					code,
					design: defaultDesign("Kaixo"),
					now: new Date(now),
				}),
			);
		}

		const result: unknown = await server.getWorker().scheduled({ cron: "0 3 * * *" });

		expect(result).toMatchObject({ outcome: "ok" });
		const rows = await env.DB.prepare("SELECT short_link_code FROM qr_designs").all();
		expect(rows.results).toEqual([{ short_link_code: "nererena" }]);
	});
});
