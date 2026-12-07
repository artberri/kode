import { describe, expect, it } from "vitest";

import { PASSING_BOT_TOKEN } from "../../__testing__/fake-bot-check";
import { emailAddress } from "../../__testing__/helpers";
import { InMemoryCookieJar } from "../../__testing__/in-memory-cookie-jar";
import { ADDRESS, APP_HOST, FROM_APP, signInHandlers } from "../../__testing__/sign-in-handlers";
import { CHALLENGE_COOKIE, SESSION_COOKIE } from "../cookie-jar";

const NOW = new Date("2026-12-01T10:00:00Z");

/** The cookie options B2 and B5 ask for, whatever their lifetime. */
const COOKIE = { httpOnly: true, secure: true, sameSite: "lax", path: "/" } as const;
const CHALLENGE_MAX_AGE = 15 * 60;
const SESSION_MAX_AGE = 90 * 24 * 60 * 60;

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

function setup() {
	return signInHandlers(NOW);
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

	it("checks the token the form's bot challenge posted, with the IP Cloudflare gives", async () => {
		const { request, botCheck } = setup();

		await request("sign-up", ADDRESS, { from: { ...FROM_APP, ip: "2001:db8::1" } });

		expect(botCheck.checked).toStrictEqual([{ token: PASSING_BOT_TOKEN, ip: "2001:db8::1" }]);
	});

	it.each(["sign-up", "sign-in"] as const)(
		"%s: keeps what was typed, sends nothing and sets no cookie when the bot check fails",
		async (kind) => {
			const { request, sender, challenges } = setup();

			const { result, cookies } = await request(kind, ADDRESS, { botToken: "" });

			expect(result).toStrictEqual({ status: "bot-check-failed", email: ADDRESS });
			expect(cookies.written).toStrictEqual([]);
			expect(sender.sent).toStrictEqual([]);
			expect(challenges.all).toStrictEqual([]);
		},
	);

	it.each(["sign-up", "sign-in"] as const)(
		"%s: keeps what was typed, sends nothing and sets no cookie when the IP is over its limit",
		async (kind) => {
			const { request, sender } = setup();
			const from = { ...FROM_APP, ip: "203.0.113.7" };
			for (let index = 0; index < 5; index += 1) {
				// oxlint-disable-next-line no-await-in-loop -- one after another, as a person would post
				await request(kind, `person${String(index)}@kode.eus`, { from });
			}

			const { result, cookies } = await request(kind, ADDRESS, { from });

			expect(result).toStrictEqual({ status: "rate-limited", email: ADDRESS });
			expect(cookies.written).toStrictEqual([]);
			expect(sender.sent).toHaveLength(5);
		},
	);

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

	it("refuses a code from an IP over its limit, keeping what was typed and the challenge cookie", async () => {
		const { ask, typeCode } = setup();
		const { cookies, code } = await ask();
		cookies.written.length = 0;
		const from = { ...FROM_APP, ip: "203.0.113.7" };
		for (let index = 0; index < 20; index += 1) {
			// oxlint-disable-next-line no-await-in-loop -- one after another, as someone guessing would
			await typeCode(wrongCodeFor(code), { from });
		}

		const { result } = await typeCode(code, { cookies, from });

		expect(result).toStrictEqual({ status: "rate-limited", code });
		expect(cookies.written).toStrictEqual([]);
		expect(
			(await typeCode(code, { cookies, from: { ...FROM_APP, ip: "198.51.100.1" } })).result,
		).toMatchObject({ status: "signed-in" });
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
