import { describe, expect, it } from "vitest";

import {
	APP_ORIGIN,
	emailAddress,
	onlyMessage,
	sessionIdOf,
	signInDependencies,
	tokenOf,
} from "../infrastructure/testing";
import { completeChallengeByLink } from "./complete-challenge-by-link";
import { currentSession } from "./current-session";
import { requestSignIn } from "./request-sign-in";
import { signOut } from "./sign-out";

const NOW = new Date("2026-12-01T10:00:00Z");
const ADDRESS = emailAddress("ane@kode.eus");

async function setup() {
	const dependencies = signInDependencies(NOW);
	await dependencies.accounts.seed(ADDRESS);
	/** Signs a new browser in to the account and gives back its session id. */
	const signIn = async () => {
		dependencies.sender.sent.length = 0;
		await requestSignIn({ email: ADDRESS, appOrigin: APP_ORIGIN }, dependencies);
		const token = tokenOf(onlyMessage(dependencies.sender));
		return sessionIdOf(await completeChallengeByLink({ token }, dependencies));
	};
	const read = async (sessionId: string) => await currentSession(sessionId, dependencies);
	return { ...dependencies, signIn, read };
}

describe("signOut", () => {
	it("ends that session only, so the account's other sessions keep working", async () => {
		const deps = await setup();
		const here = await deps.signIn();
		const elsewhere = await deps.signIn();

		expect(await signOut(here, deps)).toStrictEqual({ status: "signed-out" });

		expect(await deps.read(here)).toBeUndefined();
		expect(await deps.read(elsewhere)).toBeDefined();
	});

	it("answers the same for a session it doesn't know", async () => {
		const deps = await setup();
		const here = await deps.signIn();

		expect(await signOut("not-a-session", deps)).toStrictEqual({ status: "signed-out" });
		expect(await deps.read(here)).toBeDefined();
	});

	it("logs one line, and no session id", async () => {
		const deps = await setup();
		const here = await deps.signIn();
		deps.logger.entries.length = 0;

		await signOut(here, deps);

		expect(deps.logger.entries).toStrictEqual([
			{ event: "accounts.sign_out", outcome: "signed-out", durationMs: 0 },
		]);
	});
});
