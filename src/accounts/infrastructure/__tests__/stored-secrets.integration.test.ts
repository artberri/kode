import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";

import { CompleteChallengeByCode } from "../../application/complete-challenge-by-code";
import { RequestSignIn } from "../../application/request-sign-in";
import { RequestSignUp } from "../../application/request-sign-up";
import { signInDependencies } from "../__testing__/dependencies";
import { PASSING_BOT_TOKEN } from "../__testing__/fake-bot-check";
import {
	challengeIdOf,
	codeOf,
	emailAddress,
	onlyMessage,
	sessionIdOf,
} from "../__testing__/helpers";
import { d1Repositories } from "../__testing__/repository-backends";
import { requestGate } from "../__testing__/use-cases";

const ADDRESS = emailAddress("ane@kode.eus");
const TABLES = ["accounts", "sessions", "email_challenges", "email_requests"] as const;

describe("the accounts tables, after signing up and asking to sign in", () => {
	let local: LocalD1;

	beforeAll(async () => {
		local = await startLocalD1();
	});

	afterAll(async () => {
		await local.dispose();
	});

	it("hold no code or session id as they were given", async () => {
		// The fakes for the email, the clock and the log, and the D1 repositories in place of theirs.
		const fakes = signInDependencies(new Date("2026-12-01T10:00:00Z"));
		const dependencies = { ...fakes, ...d1Repositories(local.binding, fakes.clock) };
		const { accounts, sessions, challenges, sender, hasher, clock, logger } = dependencies;
		const gate = requestGate(dependencies);
		const signUp = new RequestSignUp(accounts, challenges, sender, hasher, gate, clock, logger);
		const signIn = new RequestSignIn(accounts, challenges, sender, hasher, gate, clock, logger);
		const complete = new CompleteChallengeByCode(
			challenges,
			accounts,
			sessions,
			hasher,
			dependencies.guessLimiter,
			clock,
			logger,
		);

		const challengeId = challengeIdOf(
			await signUp.execute({
				email: ADDRESS,
				botToken: PASSING_BOT_TOKEN,
				termsAccepted: true,
			}),
		);
		const signUpMessage = onlyMessage(sender);
		const sessionId = sessionIdOf(
			await complete.execute({ challengeId, code: codeOf(signUpMessage) }),
		);
		sender.sent.length = 0;
		// A challenge still waiting, so its secrets have a row they could leak into.
		await signIn.execute({ email: ADDRESS, botToken: PASSING_BOT_TOKEN });
		const signInMessage = onlyMessage(sender);

		const cells = await storedCells();
		expect(cells.length).toBeGreaterThan(0);
		expect(cells.filter((cell) => cell.includes(sessionId))).toEqual([]);
		for (const code of [codeOf(signUpMessage), codeOf(signInMessage)]) {
			expect(cells.filter((cell) => cell === code)).toEqual([]);
		}
		// The request log counts the address by its HMAC, and keeps it in no other form.
		const logged = await storedCells(["email_requests"]);
		expect(logged.length).toBeGreaterThan(0);
		expect(logged.filter((cell) => cell.includes(ADDRESS))).toEqual([]);
	});

	/** Every value in every row of the slice's tables, or of `tables`, as text. */
	async function storedCells(tables: readonly string[] = TABLES): Promise<string[]> {
		const results = await local.binding.batch<Record<string, unknown>>(
			tables.map((table) => local.binding.prepare(`SELECT * FROM ${table}`)),
		);
		return results.flatMap(({ results: rows }) =>
			rows.flatMap((row) => Object.values(row).map(String)),
		);
	}
});
