import { describe, expect, it } from "vitest";

import { Account } from "../../domain/account";
import { CHALLENGE_LIFETIME_MS } from "../../domain/email-challenge";
import { PASSING_BOT_TOKEN } from "../../infrastructure/__testing__/fake-bot-check";
import {
	challengeIdOf,
	codeOf,
	onlyChallenge,
	onlyMessage,
} from "../../infrastructure/__testing__/helpers";
import {
	ADDRESS,
	IP,
	MINUTE_MS,
	OTHER_ADDRESS,
	reauthenticationSetup as setup,
	repeat,
} from "../../infrastructure/__testing__/reauthentication";

const OTHER_SESSION_SECRET = "jon-session-secret";

/** The two lines a failed completion of the check logs. */
function failed(reason: string) {
	return [
		{ event: "accounts.complete_challenge", outcome: "failed", reason },
		{ event: "accounts.complete_reauthentication", outcome: "failed", durationMs: 0 },
	];
}

describe("completeReauthentication", () => {
	it("passes with the right code, uses the challenge up, and counts the session as signed in now", async () => {
		const { ask, complete, start, challenges, sessions, session, clock, sender } =
			await setup();
		const { challengeId, code } = await ask();
		clock.advance(MINUTE_MS);

		expect(await complete(challengeId, code)).toStrictEqual({ status: "passed" });

		expect(challenges.all).toStrictEqual([]);
		expect(await sessions.findByIdHash(session.idHash)).toStrictEqual(
			session.markSignedIn(clock.now()),
		);
		clock.advance(9 * MINUTE_MS);
		sender.sent.length = 0;
		expect(await start()).toStrictEqual({ status: "passed" });
		expect(sender.sent).toStrictEqual([]);
	});

	it("fails a code used twice", async () => {
		const { ask, complete } = await setup();
		const { challengeId, code } = await ask();
		await complete(challengeId, code);

		expect(await complete(challengeId, code)).toStrictEqual({ status: "failed" });
	});

	it("fails a wrong code, and leaves the session as it was", async () => {
		const { ask, complete, sessions, session, logger } = await setup();
		const { challengeId, wrongCode } = await ask();
		logger.entries.length = 0;

		expect(await complete(challengeId, wrongCode)).toStrictEqual({ status: "failed" });

		expect(await sessions.findByIdHash(session.idHash)).toStrictEqual(session);
		expect(logger.entries).toStrictEqual(failed("wrong-code"));
	});

	it("fails the right code on the 6th guess, once 5 wrong ones were typed", async () => {
		const { ask, complete, logger } = await setup();
		const { challengeId, code, wrongCode } = await ask();
		await repeat(5, async () => await complete(challengeId, wrongCode));
		logger.entries.length = 0;

		expect(await complete(challengeId, code)).toStrictEqual({ status: "failed" });
		expect(logger.entries).toStrictEqual(failed("dead"));
	});

	it("fails the right code once 15 minutes have passed", async () => {
		const { ask, complete, clock, logger } = await setup();
		const { challengeId, code } = await ask();
		clock.advance(CHALLENGE_LIFETIME_MS);
		logger.entries.length = 0;

		expect(await complete(challengeId, code)).toStrictEqual({ status: "failed" });
		expect(logger.entries).toStrictEqual(failed("expired"));
	});

	it("fails without the challenge id the browser that asked holds", async () => {
		const { ask, complete, logger } = await setup();
		const { code } = await ask();
		logger.entries.length = 0;

		expect(await complete(undefined, code)).toStrictEqual({ status: "failed" });
		expect(logger.entries).toStrictEqual(failed("no-challenge"));
	});

	it("fails in another account's session, and counts no guess against the challenge", async () => {
		const { ask, complete, signedIn, challenges, logger } = await setup();
		await signedIn(OTHER_ADDRESS, OTHER_SESSION_SECRET);
		const { challengeId, code } = await ask();
		logger.entries.length = 0;

		expect(await complete(challengeId, code, OTHER_SESSION_SECRET)).toStrictEqual({
			status: "failed",
		});
		expect(logger.entries).toStrictEqual(failed("wrong-account"));
		expect(onlyChallenge(challenges).guesses).toBe(0);
	});

	it("fails a sign-in code, and a re-authentication code can't sign in", async () => {
		const { ask, complete, requestSignIn, completeChallengeByCode, sender, logger } =
			await setup();
		sender.sent.length = 0;
		const signIn = await requestSignIn.execute({
			email: ADDRESS,
			botToken: PASSING_BOT_TOKEN,
			ip: "198.51.100.1",
		});
		logger.entries.length = 0;

		expect(await complete(challengeIdOf(signIn), codeOf(onlyMessage(sender)))).toStrictEqual({
			status: "failed",
		});
		expect(logger.entries).toStrictEqual(failed("wrong-purpose"));

		const { challengeId, code } = await ask();
		expect(await completeChallengeByCode.execute({ challengeId, code, ip: IP })).toStrictEqual({
			status: "failed",
		});
	});

	it("fails once the account's address is no longer the one the code went to", async () => {
		const { ask, complete, accounts, account, logger } = await setup();
		const { challengeId, code } = await ask();
		await accounts.save(
			Account.restore({ id: account.id, email: OTHER_ADDRESS, createdAt: account.createdAt }),
		);
		logger.entries.length = 0;

		expect(await complete(challengeId, code)).toStrictEqual({ status: "failed" });
		expect(logger.entries).toStrictEqual(failed("wrong-account"));
	});

	it("passes nothing to a browser that isn't signed in", async () => {
		const { ask, complete } = await setup();
		const { challengeId, code } = await ask();

		expect(await complete(challengeId, code, "unknown-secret")).toStrictEqual({
			status: "signed-out",
		});
	});

	it("refuses the 21st code in a minute from one IP before anything is looked up", async () => {
		const { ask, complete, challenges } = await setup();
		const { challengeId, code, wrongCode } = await ask();
		await repeat(20, async () => await complete("no-such-challenge", wrongCode));

		expect(await complete(challengeId, code)).toStrictEqual({ status: "rate-limited" });
		expect(onlyChallenge(challenges).guesses).toBe(0);
	});
});
