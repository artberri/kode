import { describe, expect, it } from "vitest";

import { CHALLENGE_LIFETIME_MS } from "../../domain/email-challenge";
import { PASSING_BOT_TOKEN } from "../../infrastructure/__testing__/fake-bot-check";
import {
	challengeIdOf,
	codeOf,
	onlyChallenge,
	onlyMessage,
} from "../../infrastructure/__testing__/helpers";
import {
	IP,
	MINUTE_MS,
	NEW_ADDRESS,
	OTHER_ADDRESS,
	reauthenticationSetup as setup,
	repeat,
	SESSION_SECRET,
} from "../../infrastructure/__testing__/reauthentication";

describe("requestEmailChange", () => {
	it("asks for the re-authentication check 11 minutes after sign-in, and sends nothing", async () => {
		const { requestChange, sender, challenges } = await setup();

		expect(await requestChange(NEW_ADDRESS)).toStrictEqual({
			status: "reauthentication-needed",
		});
		expect(sender.sent).toStrictEqual([]);
		expect(challenges.all).toStrictEqual([]);
	});

	it("sends a code to the new address once the check passed, valid 15 minutes", async () => {
		const { ask, complete, requestChange, sender, challenges, account, clock } = await setup();
		const check = await ask();
		await complete(check.challengeId, check.code);
		sender.sent.length = 0;

		const result = await requestChange(NEW_ADDRESS);

		const message = onlyMessage(sender);
		const challenge = onlyChallenge(challenges);
		expect(result).toStrictEqual({ status: "sent", challengeId: challenge.id });
		expect(message).toStrictEqual({
			kind: "email-change",
			to: NEW_ADDRESS,
			code: codeOf(message),
		});
		expect(codeOf(message)).toMatch(/^\d{6}$/u);
		expect(challenge).toMatchObject({
			purpose: "email-change",
			email: NEW_ADDRESS,
			accountId: account.id,
			guesses: 0,
			expiresAt: new Date(clock.now().getTime() + CHALLENGE_LIFETIME_MS),
		});
	});

	it("goes straight on within 10 minutes of sign-in", async () => {
		const { requestChange, sender, clock } = await setup();
		clock.advance(-2 * MINUTE_MS);

		expect(await requestChange(NEW_ADDRESS)).toMatchObject({ status: "sent" });
		expect(onlyMessage(sender)).toMatchObject({ kind: "email-change", to: NEW_ADDRESS });
	});

	it("tells a new address that has an account so, with no code, and answers as if it sent one", async () => {
		const { requestChange, accounts, account, sender, challenges, clock } = await setup();
		await accounts.seed(OTHER_ADDRESS);
		clock.advance(-2 * MINUTE_MS);

		const result = await requestChange(OTHER_ADDRESS);

		expect(result).toStrictEqual({ status: "sent", challengeId: challengeIdOf(result) });
		expect(sender.sent).toStrictEqual([{ kind: "email-change-taken", to: OTHER_ADDRESS }]);
		expect(challenges.all).toStrictEqual([]);
		expect(await accounts.findById(account.id)).toStrictEqual(account);
	});

	it("refuses an address that isn't one, and the account's own, sending nothing", async () => {
		const { requestChange, sender, clock } = await setup();
		clock.advance(-2 * MINUTE_MS);

		expect(await requestChange("ane-kode.eus")).toStrictEqual({ status: "invalid-email" });
		expect(await requestChange(" ANE@kode.eus ")).toStrictEqual({ status: "same-email" });
		expect(sender.sent).toStrictEqual([]);
	});

	it("sends nothing to a browser that isn't signed in", async () => {
		const { requestChange, sender } = await setup();

		expect(await requestChange(NEW_ADDRESS, "unknown-secret")).toStrictEqual({
			status: "signed-out",
		});
		expect(sender.sent).toStrictEqual([]);
	});

	it("refuses the 4th code for one new address in 15 minutes, counted with the sign-in forms", async () => {
		const { requestChange, requestSignUp, sender, clock } = await setup();
		clock.advance(-2 * MINUTE_MS);
		await requestSignUp.execute({
			email: NEW_ADDRESS,
			botToken: PASSING_BOT_TOKEN,
			termsAccepted: true,
			ip: "198.51.100.1",
		});
		await requestChange(NEW_ADDRESS, SESSION_SECRET, "198.51.100.2");
		await requestChange(NEW_ADDRESS, SESSION_SECRET, "198.51.100.3");

		expect(await requestChange(NEW_ADDRESS, SESSION_SECRET, "198.51.100.4")).toStrictEqual({
			status: "rate-limited",
		});
		expect(sender.sent).toHaveLength(3);
	});

	it("refuses the 6th request in a minute from one IP, counted with the sign-in forms", async () => {
		const { requestChange, requestSignIn, sender, clock } = await setup();
		clock.advance(-2 * MINUTE_MS);
		await repeat(
			5,
			async () =>
				await requestSignIn.execute({
					email: OTHER_ADDRESS,
					botToken: PASSING_BOT_TOKEN,
					ip: IP,
				}),
		);
		sender.sent.length = 0;

		expect(await requestChange(NEW_ADDRESS)).toStrictEqual({ status: "rate-limited" });
		expect(sender.sent).toStrictEqual([]);
	});

	it("logs its outcome, and neither address, the code nor the session secret", async () => {
		const { requestChange, logger, sender, clock } = await setup();
		clock.advance(-2 * MINUTE_MS);

		await requestChange(NEW_ADDRESS);

		expect(logger.entries).toStrictEqual([
			{ event: "accounts.request_email_change", outcome: "sent", durationMs: 0 },
		]);
		const logged = JSON.stringify(logger.entries);
		expect(logged).not.toContain("ane");
		expect(logged).not.toContain(codeOf(onlyMessage(sender)));
		expect(logged).not.toContain(SESSION_SECRET);
	});
});
