import { describe, expect, it } from "vitest";

import { runWithContext } from "@/shared/observability";
import { ConsoleLogger } from "@/shared/observability/infrastructure/console-logger";

import { signInDependencies } from "../../__testing__/dependencies";
import { PASSING_BOT_TOKEN } from "../../__testing__/fake-bot-check";
import {
	challengeIdOf,
	codeOf,
	emailAddress,
	onlyMessage,
	sessionIdOf,
} from "../../__testing__/helpers";
import { InMemoryCookieJar } from "../../__testing__/in-memory-cookie-jar";
import { signInUseCases } from "../../__testing__/use-cases";
import { SESSION_COOKIE } from "../cookie-jar";
import { guardDashboard, handleSignOut, signedOutPageRedirect } from "../session-handlers";

const NOW = new Date("2026-12-01T10:00:00Z");
const ADDRESS = "ane@kode.eus";
const APP_HOST = "app.kode.eus";
const FROM_APP = { origin: "https://app.kode.eus", host: APP_HOST };
const DAY_MS = 24 * 60 * 60 * 1000;

/** The cookie options B5 asks for, whatever their lifetime. */
const COOKIE = { httpOnly: true, secure: true, sameSite: "lax", path: "/" } as const;

interface From {
	readonly origin?: string;
	readonly host?: string;
}

function headers({ origin, host }: From) {
	const values = new Map<string, string>();
	if (origin !== undefined) values.set("origin", origin);
	if (host !== undefined) values.set("host", host);
	return { get: (name: string) => values.get(name.toLowerCase()) ?? null };
}

/**
 * A browser signed up at `NOW`, holding its session cookie. The logger writes real log lines, so
 * a test can see the account's id on them.
 */
async function signedIn() {
	const lines: string[] = [];
	const dependencies = {
		...signInDependencies(NOW),
		logger: new ConsoleLogger({
			log: (line: string) => {
				lines.push(line);
			},
			error: (line: string) => {
				lines.push(line);
			},
		}),
	};
	const useCases = signInUseCases(dependencies);
	const requested = await useCases.requestSignUp.execute({
		email: emailAddress(ADDRESS),
		botToken: PASSING_BOT_TOKEN,
		termsAccepted: true,
	});
	const sessionId = sessionIdOf(
		await useCases.completeChallengeByCode.execute({
			challengeId: challengeIdOf(requested),
			code: codeOf(onlyMessage(dependencies.sender)),
		}),
	);
	lines.length = 0;
	const account = await dependencies.accounts.findByEmail(emailAddress(ADDRESS));
	const cookies = new InMemoryCookieJar({ [SESSION_COOKIE]: sessionId });
	const signOut = async (from: From = FROM_APP, jar: InMemoryCookieJar = cookies) =>
		await runWithContext(
			async () =>
				await handleSignOut(useCases.currentSession, useCases.signOut, {
					cookies: jar,
					headers: headers(from),
					appHost: APP_HOST,
				}),
		);
	return {
		...dependencies,
		useCases,
		cookies,
		sessionId,
		accountId: account?.id,
		/** The log lines written since sign-in, parsed. */
		logged: () => lines.map((line) => JSON.parse(line) as unknown),
		signOut,
	};
}

describe("the dashboard's guard", () => {
	it("lets a signed-in browser in, as its account", async () => {
		const { useCases, cookies, accountId } = await signedIn();

		expect(await guardDashboard(useCases.currentSession, cookies)).toStrictEqual({
			status: "signed-in",
			session: { accountId, email: ADDRESS, accountCreatedAt: NOW, signedInAt: NOW },
		});
	});

	it("sends a browser with no session cookie to the sign-in page", async () => {
		const { useCases } = await signedIn();

		expect(
			await guardDashboard(useCases.currentSession, new InMemoryCookieJar()),
		).toStrictEqual({ status: "signed-out", redirectTo: "/hasi-saioa" });
	});

	it("sends a browser whose session was idle 15 days to the sign-in page", async () => {
		const { useCases, cookies, clock } = await signedIn();
		clock.advance(15 * DAY_MS);

		expect(await guardDashboard(useCases.currentSession, cookies)).toStrictEqual({
			status: "signed-out",
			redirectTo: "/hasi-saioa",
		});
	});

	it("renews a session used after a day in the store, and leaves its cookie as it was", async () => {
		const { useCases, cookies, clock, sessions } = await signedIn();
		clock.advance(2 * DAY_MS);

		await guardDashboard(useCases.currentSession, cookies);

		expect(sessions.all[0]?.lastUsedAt).toStrictEqual(new Date(NOW.getTime() + 2 * DAY_MS));
		expect(cookies.written).toStrictEqual([]);
	});
});

describe("the sign-up and sign-in pages", () => {
	it("send a signed-in browser to the dashboard", async () => {
		const { useCases, cookies } = await signedIn();

		expect(await signedOutPageRedirect(useCases.currentSession, cookies)).toBe("/");
	});

	it("show themselves to a browser with no session, or an expired one", async () => {
		const { useCases, cookies, clock } = await signedIn();

		expect(
			await signedOutPageRedirect(useCases.currentSession, new InMemoryCookieJar()),
		).toBeUndefined();
		clock.advance(15 * DAY_MS);
		expect(await signedOutPageRedirect(useCases.currentSession, cookies)).toBeUndefined();
	});
});

describe("signing out", () => {
	it("ends the session, clears its cookie and goes to the sign-in page", async () => {
		const { signOut, cookies, sessions, useCases, sessionId } = await signedIn();

		expect(await signOut()).toStrictEqual({ status: "signed-out", redirectTo: "/hasi-saioa" });
		expect(sessions.all).toStrictEqual([]);
		expect(cookies.written).toStrictEqual([
			{ name: SESSION_COOKIE, value: "", options: { ...COOKIE, maxAge: 0 } },
		]);
		expect(await useCases.currentSession.execute(sessionId)).toBeUndefined();
	});

	it("logs one line with its outcome, carrying the account's id", async () => {
		const { signOut, logged, accountId } = await signedIn();

		await signOut();

		expect(logged()).toStrictEqual([
			{ event: "accounts.sign_out", outcome: "signed-out", durationMs: 0, accountId },
		]);
	});

	it("clears the cookie of a browser whose session has already ended", async () => {
		const { signOut, cookies, clock } = await signedIn();
		clock.advance(15 * DAY_MS);

		expect(await signOut()).toStrictEqual({ status: "signed-out", redirectTo: "/hasi-saioa" });
		expect(cookies.written).toStrictEqual([
			{ name: SESSION_COOKIE, value: "", options: { ...COOKIE, maxAge: 0 } },
		]);
	});

	it("goes to the sign-in page from a browser with no session cookie, logging nothing", async () => {
		const { signOut, logged } = await signedIn();

		expect(await signOut(FROM_APP, new InMemoryCookieJar())).toStrictEqual({
			status: "signed-out",
			redirectTo: "/hasi-saioa",
		});
		expect(logged()).toStrictEqual([]);
	});

	it.each([
		["no Origin", { host: APP_HOST }],
		["a foreign Origin", { origin: "https://evil.example", host: APP_HOST }],
	])("refuses a sign-out with %s, and nothing changes", async (_, from) => {
		const { signOut, cookies, sessions, logged } = await signedIn();

		expect(await signOut(from)).toStrictEqual({ status: "refused" });
		expect(sessions.all).toHaveLength(1);
		expect(cookies.written).toStrictEqual([]);
		expect(logged()).toStrictEqual([]);
	});
});
