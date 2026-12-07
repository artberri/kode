import { describe, expect, it } from "vitest";

import { uuidv7 } from "@/shared/db/uuidv7";

import { CHALLENGE_LIFETIME_MS } from "../../domain/email-challenge";
import { Session } from "../../domain/session";
import { PASSING_BOT_TOKEN } from "../../infrastructure/__testing__/fake-bot-check";
import { onlyChallenge, onlyMessage } from "../../infrastructure/__testing__/helpers";
import {
	ADDRESS,
	NEW_ADDRESS,
	OTHER_ADDRESS,
	reauthenticationSetup,
	repeat,
	SESSION_SECRET,
	SIGNED_IN_AT,
} from "../../infrastructure/__testing__/reauthentication";

const OTHER_SESSION_SECRET = "jon-session-secret";

/** The two lines a failed email change logs. */
function failed(reason: string) {
	return [
		{ event: "accounts.complete_challenge", outcome: "failed", reason },
		{ event: "accounts.complete_email_change", outcome: "failed", durationMs: 0 },
	];
}

/** The re-authentication setup, with the account signed in on a second browser too. */
async function setup() {
	const context = await reauthenticationSetup();
	const { sessions, hasher, account } = context;
	const secondSession = Session.create({
		id: uuidv7(SIGNED_IN_AT.getTime() + 1),
		idHash: await hasher.hashToken("ane-phone-secret"),
		accountId: account.id,
		now: SIGNED_IN_AT,
	});
	await sessions.save(secondSession);
	return { ...context, secondSession };
}

describe("completeEmailChange", () => {
	it("changes the address with the right code, uses the challenge up, and ends every other session", async () => {
		const { askChange, completeChange, accounts, account, sessions, session, challenges } =
			await setup();
		const { challengeId, code } = await askChange();

		expect(await completeChange(challengeId, code)).toStrictEqual({ status: "changed" });

		expect(await accounts.findById(account.id)).toStrictEqual(account.changeEmail(NEW_ADDRESS));
		expect(challenges.all).toStrictEqual([]);
		expect(sessions.all.map(({ id }) => id)).toStrictEqual([session.id]);
	});

	it("signs in with the new address afterwards, and no longer with the old one", async () => {
		const { askChange, completeChange, requestSignIn, sender } = await setup();
		const { challengeId, code } = await askChange();
		await completeChange(challengeId, code);
		sender.sent.length = 0;

		await requestSignIn.execute({
			email: NEW_ADDRESS,
			botToken: PASSING_BOT_TOKEN,
			ip: "198.51.100.1",
		});
		expect(onlyMessage(sender)).toMatchObject({ kind: "sign-in", to: NEW_ADDRESS });
		sender.sent.length = 0;
		await requestSignIn.execute({
			email: ADDRESS,
			botToken: PASSING_BOT_TOKEN,
			ip: "198.51.100.2",
		});
		expect(onlyMessage(sender)).toMatchObject({ kind: "no-account", to: ADDRESS });
	});

	it("fails a wrong code, and changes nothing", async () => {
		const { askChange, completeChange, accounts, account, sessions, logger } = await setup();
		const { challengeId, wrongCode } = await askChange();
		const sessionsBefore = sessions.all;
		logger.entries.length = 0;

		expect(await completeChange(challengeId, wrongCode)).toStrictEqual({ status: "failed" });

		expect(await accounts.findById(account.id)).toStrictEqual(account);
		expect(sessions.all).toStrictEqual(sessionsBefore);
		expect(logger.entries).toStrictEqual(failed("wrong-code"));
	});

	it("fails the right code on the 6th guess, once 5 wrong ones were typed", async () => {
		const { askChange, completeChange, logger } = await setup();
		const { challengeId, code, wrongCode } = await askChange();
		await repeat(5, async () => await completeChange(challengeId, wrongCode));
		logger.entries.length = 0;

		expect(await completeChange(challengeId, code)).toStrictEqual({ status: "failed" });
		expect(logger.entries).toStrictEqual(failed("dead"));
	});

	it("fails the right code once 15 minutes have passed", async () => {
		const { askChange, completeChange, clock, logger } = await setup();
		const { challengeId, code } = await askChange();
		clock.advance(CHALLENGE_LIFETIME_MS);
		logger.entries.length = 0;

		expect(await completeChange(challengeId, code)).toStrictEqual({ status: "failed" });
		expect(logger.entries).toStrictEqual(failed("expired"));
	});

	it("fails in another account's session, and counts no guess against the challenge", async () => {
		const { askChange, completeChange, signedIn, challenges, logger } = await setup();
		await signedIn(OTHER_ADDRESS, OTHER_SESSION_SECRET);
		const { challengeId, code } = await askChange();
		logger.entries.length = 0;

		expect(await completeChange(challengeId, code, OTHER_SESSION_SECRET)).toStrictEqual({
			status: "failed",
		});
		expect(logger.entries).toStrictEqual(failed("wrong-account"));
		expect(onlyChallenge(challenges).guesses).toBe(0);
	});

	it("fails a re-authentication code, and an email-change code can't pass the check", async () => {
		const { ask, complete, askChange, completeChange, logger } = await setup();
		const check = await ask();
		logger.entries.length = 0;

		expect(await completeChange(check.challengeId, check.code)).toStrictEqual({
			status: "failed",
		});
		expect(logger.entries).toStrictEqual(failed("wrong-purpose"));

		const change = await askChange();
		expect(await complete(change.challengeId, change.code)).toStrictEqual({ status: "failed" });
	});

	it("fails once the new address got an account in between, and changes nothing", async () => {
		const { askChange, completeChange, accounts, account, sessions, logger } = await setup();
		const { challengeId, code } = await askChange();
		await accounts.seed(NEW_ADDRESS);
		const sessionsBefore = sessions.all;
		logger.entries.length = 0;

		expect(await completeChange(challengeId, code)).toStrictEqual({ status: "failed" });

		expect(await accounts.findById(account.id)).toStrictEqual(account);
		expect(sessions.all).toStrictEqual(sessionsBefore);
		expect(logger.entries).toStrictEqual(failed("email-taken"));
	});

	it("changes nothing for a browser that isn't signed in", async () => {
		const { askChange, completeChange, accounts, account } = await setup();
		const { challengeId, code } = await askChange();

		expect(await completeChange(challengeId, code, "unknown-secret")).toStrictEqual({
			status: "signed-out",
		});
		expect(await accounts.findById(account.id)).toStrictEqual(account);
	});

	it("refuses the 21st code in a minute from one IP before anything is looked up", async () => {
		const { askChange, completeChange, challenges } = await setup();
		const { challengeId, code, wrongCode } = await askChange();
		// The check's own code was the first of the 20 this IP may type in a minute.
		await repeat(19, async () => await completeChange("no-such-challenge", wrongCode));

		expect(await completeChange(challengeId, code)).toStrictEqual({ status: "rate-limited" });
		expect(onlyChallenge(challenges).guesses).toBe(0);
	});

	it("logs its outcome, and neither address, the code nor the session secret", async () => {
		const { askChange, completeChange, logger } = await setup();
		const { challengeId, code } = await askChange();
		logger.entries.length = 0;

		await completeChange(challengeId, code);

		expect(logger.entries).toStrictEqual([
			{ event: "accounts.complete_email_change", outcome: "changed", durationMs: 0 },
		]);
		const logged = JSON.stringify(logger.entries);
		expect(logged).not.toContain("ane");
		expect(logged).not.toContain(code);
		expect(logged).not.toContain(SESSION_SECRET);
	});
});
