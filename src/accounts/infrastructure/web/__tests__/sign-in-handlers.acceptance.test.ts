import { describe, expect, it } from "vitest";

import { codeOf, emailAddress, onlyMessage, signInDependencies } from "../../__testing__/helpers";
import { InMemoryCookieJar } from "../../__testing__/in-memory-cookie-jar";
import { signInUseCases } from "../../__testing__/use-cases";
import { CHALLENGE_COOKIE, SESSION_COOKIE } from "../cookie-jar";
import { handleCode, handleRequest } from "../sign-in-handlers";

const NOW = new Date("2026-12-01T10:00:00Z");
const ADDRESS = "ane@kode.eus";
const APP_HOST = "app.kode.eus";
const FROM_APP = { origin: "https://app.kode.eus", host: APP_HOST };

/** The cookie options B2 and B5 ask for, whatever their lifetime. */
const COOKIE = { httpOnly: true, secure: true, sameSite: "lax", path: "/" } as const;
const CHALLENGE_MAX_AGE = 15 * 60;
const SESSION_MAX_AGE = 90 * 24 * 60 * 60;

/** Where a post came from: its `Origin` and `Host` headers, when it has them. */
interface From {
	readonly origin?: string;
	readonly host?: string;
}

interface Browser {
	readonly cookies?: InMemoryCookieJar;
	readonly from?: From;
}

/** A code other than `code`, the same length. */
function wrongCodeFor(code: string): string {
	return code === "000000" ? "000001" : "000000";
}

/** A cookie the browser holds, failing loudly when it holds none. */
function cookieIn(cookies: InMemoryCookieJar, name: string): string {
	const value = cookies.get(name);
	if (value === undefined) {
		throw new Error(`The browser holds no ${name} cookie`);
	}
	return value;
}

function headers({ origin, host }: From) {
	const values = new Map<string, string>();
	if (origin !== undefined) values.set("origin", origin);
	if (host !== undefined) values.set("host", host);
	return { get: (name: string) => values.get(name.toLowerCase()) ?? null };
}

function form(fields: Readonly<Record<string, string>>): FormData {
	const data = new FormData();
	for (const [name, value] of Object.entries(fields)) data.set(name, value);
	return data;
}

function setup() {
	const dependencies = signInDependencies(NOW);
	const useCases = signInUseCases(dependencies);
	const request = async (
		kind: "sign-up" | "sign-in",
		email: string,
		{ cookies = new InMemoryCookieJar(), from = FROM_APP }: Browser = {},
	) => ({
		cookies,
		result: await handleRequest(
			kind === "sign-up" ? useCases.requestSignUp : useCases.requestSignIn,
			form({ email }),
			{ cookies, headers: headers(from), appHost: APP_HOST },
		),
	});
	const typeCode = async (
		code: string,
		{ cookies = new InMemoryCookieJar(), from = FROM_APP }: Browser = {},
	) => ({
		cookies,
		result: await handleCode(useCases.completeChallengeByCode, form({ code }), {
			cookies,
			headers: headers(from),
			appHost: APP_HOST,
		}),
	});
	/** Asks in a browser, a new one by default, and gives back its cookies and the emailed code. */
	const ask = async (
		kind: "sign-up" | "sign-in" = "sign-up",
		{ email = ADDRESS, cookies = new InMemoryCookieJar() } = {},
	) => {
		dependencies.sender.sent.length = 0;
		await request(kind, email, { cookies });
		return { cookies, code: codeOf(onlyMessage(dependencies.sender)) };
	};
	return { ...dependencies, request, typeCode, ask };
}

describe("asking to sign up or in", () => {
	it("sign-up: sets the challenge cookie and goes to the code page", async () => {
		const { request, challenges } = setup();

		const { result, cookies } = await request("sign-up", ADDRESS);

		expect(result).toStrictEqual({ status: "sent", redirectTo: "/hasi-saioa/kodea" });
		expect(cookies.written).toStrictEqual([
			{
				name: CHALLENGE_COOKIE,
				value: challenges.all[0]?.id,
				options: { ...COOKIE, maxAge: CHALLENGE_MAX_AGE },
			},
		]);
	});

	it("sign-in: sets the challenge cookie and goes to the code page", async () => {
		const { request, challenges, accounts } = setup();
		await accounts.seed(emailAddress(ADDRESS));

		const { result, cookies } = await request("sign-in", ADDRESS);

		expect(result).toStrictEqual({ status: "sent", redirectTo: "/hasi-saioa/kodea" });
		expect(cookies.written).toStrictEqual([
			{
				name: CHALLENGE_COOKIE,
				value: challenges.all[0]?.id,
				options: { ...COOKIE, maxAge: CHALLENGE_MAX_AGE },
			},
		]);
	});

	it.each(["sign-up", "sign-in"] as const)(
		"%s: answers the same whether the address has an account or not",
		async (kind) => {
			const withAccount = setup();
			await withAccount.accounts.seed(emailAddress(ADDRESS));
			const without = setup();

			expect((await withAccount.request(kind, ADDRESS)).result).toStrictEqual(
				(await without.request(kind, ADDRESS)).result,
			);
		},
	);

	it("keeps what was typed and sets no cookie for an invalid address", async () => {
		const { request } = setup();

		const { result, cookies } = await request("sign-up", "ane@kode");

		expect(result).toStrictEqual({ status: "invalid-email", email: "ane@kode" });
		expect(cookies.written).toStrictEqual([]);
	});

	it("says the email couldn't be sent, and sets no cookie", async () => {
		const { request, sender } = setup();
		sender.failWith("E_DAILY_LIMIT_EXCEEDED");

		const { result, cookies } = await request("sign-in", ADDRESS);

		expect(result).toStrictEqual({ status: "send-failed", email: ADDRESS });
		expect(cookies.written).toStrictEqual([]);
	});

	it("logs one line with its outcome", async () => {
		const { request, logger } = setup();

		await request("sign-up", ADDRESS);

		expect(
			logger.entries.filter((entry) => entry.event === "accounts.request_sign_up"),
		).toStrictEqual([{ event: "accounts.request_sign_up", outcome: "sent", durationMs: 0 }]);
	});

	it.each([
		["no Origin", { host: APP_HOST }],
		["a foreign Origin", { origin: "https://evil.example", host: APP_HOST }],
	])("refuses a request with %s, and nothing changes", async (_, from) => {
		const { request, challenges, sender, logger } = setup();

		const { result, cookies } = await request("sign-up", ADDRESS, { from });

		expect(result).toStrictEqual({ status: "refused", email: ADDRESS });
		expect(cookies.written).toStrictEqual([]);
		expect(challenges.all).toStrictEqual([]);
		expect(sender.sent).toStrictEqual([]);
		expect(logger.entries).toStrictEqual([]);
	});
});

describe("typing the code", () => {
	it("signs in with the right code: sets the session cookie, clears the challenge's, goes to the dashboard", async () => {
		const { ask, typeCode, sessions } = setup();
		const { cookies, code } = await ask();
		cookies.written.length = 0;

		const { result } = await typeCode(code, { cookies });

		expect(result).toStrictEqual({ status: "signed-in", redirectTo: "/" });
		expect(sessions.all).toHaveLength(1);
		expect(cookies.written).toStrictEqual([
			{
				name: SESSION_COOKIE,
				value: cookies.get(SESSION_COOKIE),
				options: { ...COOKIE, maxAge: SESSION_MAX_AGE },
			},
			{ name: CHALLENGE_COOKIE, value: "", options: { ...COOKIE, maxAge: 0 } },
		]);
	});

	it("takes a code pasted with spaces", async () => {
		const { ask, typeCode } = setup();
		const { cookies, code } = await ask();

		const { result } = await typeCode(`${code.slice(0, 3)} ${code.slice(3)}`, { cookies });

		expect(result).toMatchObject({ status: "signed-in" });
	});

	it("fails a wrong code, keeping what was typed, and the challenge cookie", async () => {
		const { ask, typeCode } = setup();
		const { cookies, code } = await ask();
		cookies.written.length = 0;
		const wrong = wrongCodeFor(code);

		const { result } = await typeCode(wrong, { cookies });

		expect(result).toStrictEqual({ status: "failed", code: wrong });
		expect(cookies.written).toStrictEqual([]);
	});

	it("fails a used code the same way", async () => {
		const { ask, typeCode } = setup();
		const { cookies, code } = await ask();
		const challenge = cookieIn(cookies, CHALLENGE_COOKIE);
		await typeCode(code, { cookies });

		const again = new InMemoryCookieJar({ [CHALLENGE_COOKIE]: challenge });
		expect((await typeCode(code, { cookies: again })).result).toStrictEqual({
			status: "failed",
			code,
		});
	});

	it("fails like a wrong code in a browser with no challenge cookie", async () => {
		const { ask, typeCode } = setup();
		const { code } = await ask();

		const { result, cookies } = await typeCode(code);

		expect(result).toStrictEqual({ status: "failed", code });
		expect(cookies.written).toStrictEqual([]);
	});

	it("ends the session of the account the browser was signed in to", async () => {
		const { ask, typeCode, sessions, accounts } = setup();
		const other = await accounts.seed(emailAddress("jon@kode.eus"));
		const browser = await ask("sign-in", { email: "jon@kode.eus" });
		await typeCode(browser.code, { cookies: browser.cookies });
		expect(sessions.all).toMatchObject([{ accountId: other.id }]);

		const { code } = await ask("sign-up", { cookies: browser.cookies });
		await typeCode(code, { cookies: browser.cookies });

		const account = await accounts.findByEmail(emailAddress(ADDRESS));
		expect(sessions.all).toMatchObject([{ accountId: account?.id }]);
	});

	it("logs one line with its outcome", async () => {
		const { ask, typeCode, logger } = setup();
		const { cookies, code } = await ask();
		logger.entries.length = 0;

		await typeCode(code, { cookies });

		expect(logger.entries).toStrictEqual([
			{ event: "accounts.complete_challenge_by_code", outcome: "signed-in", durationMs: 0 },
		]);
	});

	it.each([
		["no Origin", { host: APP_HOST }],
		["a foreign Origin", { origin: "https://evil.example", host: APP_HOST }],
	])("refuses a code posted with %s, and nothing changes", async (_, from) => {
		const { ask, typeCode, sessions, challenges } = setup();
		const { cookies, code } = await ask();
		cookies.written.length = 0;

		const { result } = await typeCode(code, { cookies, from });

		expect(result).toStrictEqual({ status: "refused", code });
		expect(cookies.written).toStrictEqual([]);
		expect(sessions.all).toStrictEqual([]);
		expect(challenges.all).toHaveLength(1);
	});
});
