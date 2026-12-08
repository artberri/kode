import { describe, expect, it } from "vitest";

import { InMemoryCookieJar } from "../../__testing__/in-memory-cookie-jar";
import { NEW_ADDRESS, OTHER_ADDRESS } from "../../__testing__/reauthentication";
import {
	APP_HOST,
	settingsHandlers as setup,
	wrongCodeFor,
} from "../../__testing__/settings-handlers";
import { CHALLENGE_COOKIE } from "../cookie-jar";

const MINUTE_MS = 60 * 1000;
const COOKIE = { httpOnly: true, secure: true, sameSite: "lax", path: "/" } as const;

describe("starting the check from the settings page", () => {
	it("goes straight to the next page within 10 minutes of sign-in, setting no cookie", async () => {
		const { startCheck, browser, clock } = await setup();
		clock.advance(-2 * MINUTE_MS);
		const cookies = browser();

		expect(await startCheck(cookies)).toStrictEqual({
			status: "passed",
			redirectTo: "/ezarpenak/helbidea",
		});
		expect(cookies.written).toStrictEqual([]);
	});

	it("sends a code later, sets the challenge cookie and goes to the code page", async () => {
		const { startCheck, browser, challenges } = await setup();
		const cookies = browser();

		expect(await startCheck(cookies)).toStrictEqual({
			status: "code-sent",
			redirectTo: "/ezarpenak/kodea?ondoren=helbidea",
		});
		expect(cookies.written).toStrictEqual([
			{
				name: CHALLENGE_COOKIE,
				value: challenges.all[0]?.id,
				options: { ...COOKIE, maxAge: 15 * 60 },
			},
		]);
	});

	it("sends a browser with no session to sign in", async () => {
		const { startCheck, sender } = await setup();

		expect(await startCheck(new InMemoryCookieJar())).toStrictEqual({
			status: "signed-out",
			redirectTo: "/hasi-saioa",
		});
		expect(sender.sent).toStrictEqual([]);
	});

	it("refuses a post from another origin, and sends nothing", async () => {
		const { startCheck, browser, sender } = await setup();

		expect(
			await startCheck(browser(), { origin: "https://evil.example", host: APP_HOST }),
		).toStrictEqual({ status: "refused" });
		expect(sender.sent).toStrictEqual([]);
	});
});

describe("typing the re-authentication code", () => {
	it("passes with the right code, clears the challenge cookie and goes to the next page", async () => {
		const { startCheck, typeCheckCode, browser, sentCode } = await setup();
		const cookies = browser();
		await startCheck(cookies);
		cookies.written.length = 0;

		expect(await typeCheckCode(cookies, sentCode())).toStrictEqual({
			status: "passed",
			redirectTo: "/ezarpenak/helbidea",
		});
		expect(cookies.written).toStrictEqual([
			{ name: CHALLENGE_COOKIE, value: "", options: { ...COOKIE, maxAge: 0 } },
		]);
	});

	it("goes back to the settings page for a next page it doesn't know", async () => {
		const { startCheck, typeCheckCode, browser, sentCode } = await setup();
		const cookies = browser();
		await startCheck(cookies);

		expect(await typeCheckCode(cookies, sentCode(), "https://evil.example")).toStrictEqual({
			status: "passed",
			redirectTo: "/ezarpenak",
		});
	});

	it("fails a wrong code, keeping what was typed and the challenge cookie", async () => {
		const { startCheck, typeCheckCode, browser, sentCode, challengeOf } = await setup();
		const cookies = browser();
		await startCheck(cookies);
		const wrong = wrongCodeFor(sentCode());

		expect(await typeCheckCode(cookies, wrong)).toStrictEqual({
			status: "failed",
			code: wrong,
		});
		expect(challengeOf(cookies)).toBeDefined();
	});
});

/** A browser past the check, as the new-address form finds it. */
async function checked() {
	const context = await setup();
	context.clock.advance(-2 * MINUTE_MS);
	return { ...context, cookies: context.browser() };
}

describe("changing the address", () => {
	it("sends a code to the new address, sets the challenge cookie and goes to its code page", async () => {
		const { requestChange, cookies, challenges } = await checked();

		expect(await requestChange(cookies, NEW_ADDRESS)).toStrictEqual({
			status: "sent",
			redirectTo: "/ezarpenak/helbidea/kodea",
		});
		expect(cookies.written).toStrictEqual([
			{
				name: CHALLENGE_COOKIE,
				value: challenges.all[0]?.id,
				options: { ...COOKIE, maxAge: 15 * 60 },
			},
		]);
	});

	it("answers the same for a new address that has an account", async () => {
		const { requestChange, cookies, accounts } = await checked();
		await accounts.seed(OTHER_ADDRESS);

		expect(await requestChange(cookies, OTHER_ADDRESS)).toMatchObject({
			status: "sent",
			redirectTo: "/ezarpenak/helbidea/kodea",
		});
	});

	it.each([
		["ane@kode", "invalid-email"],
		["ane@kode.eus", "same-email"],
	])("keeps %s and says why, setting no cookie", async (email, status) => {
		const { requestChange, cookies } = await checked();

		expect(await requestChange(cookies, email)).toStrictEqual({ status, email });
		expect(cookies.written).toStrictEqual([]);
	});

	it("says the check expired once 10 minutes have passed since it", async () => {
		const { requestChange, browser } = await setup();

		expect(await requestChange(browser(), NEW_ADDRESS)).toStrictEqual({
			status: "reauthentication-needed",
			email: NEW_ADDRESS,
		});
	});

	it("changes the address with the right code, clears the challenge cookie and says so on the settings page", async () => {
		const { requestChange, typeChangeCode, cookies, sentCode, accounts, account } =
			await checked();
		await requestChange(cookies, NEW_ADDRESS);
		cookies.written.length = 0;

		expect(await typeChangeCode(cookies, sentCode())).toStrictEqual({
			status: "changed",
			redirectTo: "/ezarpenak?helbidea=aldatuta",
		});
		expect(cookies.written).toStrictEqual([
			{ name: CHALLENGE_COOKIE, value: "", options: { ...COOKIE, maxAge: 0 } },
		]);
		expect((await accounts.findById(account.id))?.email).toBe(NEW_ADDRESS);
	});

	it("fails a wrong code, and the address stays", async () => {
		const { requestChange, typeChangeCode, cookies, sentCode, accounts, account } =
			await checked();
		await requestChange(cookies, NEW_ADDRESS);
		const wrong = wrongCodeFor(sentCode());

		expect(await typeChangeCode(cookies, wrong)).toStrictEqual({
			status: "failed",
			code: wrong,
		});
		expect(await accounts.findById(account.id)).toStrictEqual(account);
	});
});
