import { describe, expect, it } from "vitest";

import { CHALLENGE_LIFETIME_MS } from "../../domain/email-challenge";
import { PASSING_BOT_TOKEN } from "../../infrastructure/__testing__/fake-bot-check";
import { codeOf, onlyChallenge, onlyMessage } from "../../infrastructure/__testing__/helpers";
import {
	ADDRESS,
	IP,
	MINUTE_MS,
	OTHER_ADDRESS,
	reauthenticationSetup as setup,
	repeat,
	SESSION_SECRET,
} from "../../infrastructure/__testing__/reauthentication";

describe("startReauthentication", () => {
	it("passes at once 9 minutes after sign-in, sending nothing", async () => {
		const { start, clock, sender, challenges } = await setup();
		// Back to 9 minutes after sign-in: `setup` leaves the clock at 11.
		clock.advance(-2 * MINUTE_MS);

		expect(await start()).toStrictEqual({ status: "passed" });
		expect(sender.sent).toStrictEqual([]);
		expect(challenges.all).toStrictEqual([]);
	});

	it("sends a code to the account's address 11 minutes after sign-in, valid 15 minutes", async () => {
		const { start, sender, challenges, account, clock } = await setup();

		const result = await start();

		const message = onlyMessage(sender);
		const challenge = onlyChallenge(challenges);
		expect(result).toStrictEqual({ status: "code-sent", challengeId: challenge.id });
		expect(message).toStrictEqual({
			kind: "reauthentication",
			to: ADDRESS,
			code: codeOf(message),
		});
		expect(codeOf(message)).toMatch(/^\d{6}$/u);
		expect(challenge).toMatchObject({
			purpose: "reauthentication",
			email: ADDRESS,
			accountId: account.id,
			guesses: 0,
			expiresAt: new Date(clock.now().getTime() + CHALLENGE_LIFETIME_MS),
		});
	});

	it("sends nothing to a browser that isn't signed in, or whose session expired", async () => {
		const { start, sender, session, clock } = await setup();

		expect(await start("unknown-secret")).toStrictEqual({ status: "signed-out" });

		clock.advance(session.expiresAt.getTime() - clock.now().getTime());
		expect(await start()).toStrictEqual({ status: "signed-out" });
		expect(sender.sent).toStrictEqual([]);
	});

	it("sends nothing when the session's account is gone", async () => {
		const { start, sender, accounts, account } = await setup();
		await accounts.delete(account.id);

		expect(await start()).toStrictEqual({ status: "signed-out" });
		expect(sender.sent).toStrictEqual([]);
	});

	it("asks for no bot check: the session stands in for it", async () => {
		const { start, botCheck } = await setup();

		await start();

		expect(botCheck.checked).toStrictEqual([]);
	});

	it("refuses the 4th code for one address in 15 minutes, counted with the sign-in forms", async () => {
		const { start, requestSignIn, sender } = await setup();
		await requestSignIn.execute({
			email: ADDRESS,
			botToken: PASSING_BOT_TOKEN,
			ip: "198.51.100.1",
		});
		await start(SESSION_SECRET, "198.51.100.2");
		await start(SESSION_SECRET, "198.51.100.3");

		expect(await start(SESSION_SECRET, "198.51.100.4")).toStrictEqual({
			status: "rate-limited",
		});
		expect(sender.sent).toHaveLength(3);
	});

	it("refuses the 6th request in a minute from one IP, counted with the sign-in forms", async () => {
		const { start, requestSignIn, sender } = await setup();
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

		expect(await start()).toStrictEqual({ status: "rate-limited" });
		expect(sender.sent).toStrictEqual([]);
	});

	it("logs its outcome, and no address, code or session secret", async () => {
		const { start, logger, sender } = await setup();

		await start();

		expect(logger.entries).toStrictEqual([
			{ event: "accounts.start_reauthentication", outcome: "code-sent", durationMs: 0 },
		]);
		const logged = JSON.stringify(logger.entries);
		expect(logged).not.toContain("ane");
		expect(logged).not.toContain(codeOf(onlyMessage(sender)));
		expect(logged).not.toContain(SESSION_SECRET);
	});
});
