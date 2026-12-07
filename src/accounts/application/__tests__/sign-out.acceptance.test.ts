import { describe, expect, it } from "vitest";

import { signInDependencies } from "../../infrastructure/__testing__/dependencies";
import { PASSING_BOT_TOKEN } from "../../infrastructure/__testing__/fake-bot-check";
import {
	challengeIdOf,
	codeOf,
	emailAddress,
	onlyMessage,
	sessionIdOf,
} from "../../infrastructure/__testing__/helpers";
import { signInUseCases } from "../../infrastructure/__testing__/use-cases";

const NOW = new Date("2026-12-01T10:00:00Z");
const ADDRESS = emailAddress("ane@kode.eus");

async function setup() {
	const dependencies = signInDependencies(NOW);
	const useCases = signInUseCases(dependencies);
	await dependencies.accounts.seed(ADDRESS);
	/** Signs a new browser in to the account and gives back its session id. */
	const signIn = async () => {
		dependencies.sender.sent.length = 0;
		const requested = await useCases.requestSignIn.execute({
			email: ADDRESS,
			botToken: PASSING_BOT_TOKEN,
		});
		return sessionIdOf(
			await useCases.completeChallengeByCode.execute({
				challengeId: challengeIdOf(requested),
				code: codeOf(onlyMessage(dependencies.sender)),
			}),
		);
	};
	const read = async (sessionId: string) => await useCases.currentSession.execute(sessionId);
	return { ...dependencies, useCases, signIn, read };
}

describe("signOut", () => {
	it("ends that session only, so the account's other sessions keep working", async () => {
		const deps = await setup();
		const here = await deps.signIn();
		const elsewhere = await deps.signIn();

		expect(await deps.useCases.signOut.execute(here)).toStrictEqual({ status: "signed-out" });

		expect(await deps.read(here)).toBeUndefined();
		expect(await deps.read(elsewhere)).toBeDefined();
	});

	it("answers the same for a session it doesn't know", async () => {
		const deps = await setup();
		const here = await deps.signIn();

		expect(await deps.useCases.signOut.execute("not-a-session")).toStrictEqual({
			status: "signed-out",
		});
		expect(await deps.read(here)).toBeDefined();
	});

	it("logs one line, and no session id", async () => {
		const deps = await setup();
		const here = await deps.signIn();
		deps.logger.entries.length = 0;

		await deps.useCases.signOut.execute(here);

		expect(deps.logger.entries).toStrictEqual([
			{ event: "accounts.sign_out", outcome: "signed-out", durationMs: 0 },
		]);
	});
});
