import { describe, expect, it } from "vitest";

import { uuidv7 } from "@/shared/db/uuidv7";

import { Session } from "../../domain/session";
import { PASSING_BOT_TOKEN } from "../../infrastructure/__testing__/fake-bot-check";
import { challengeIdOf, codeOf, onlyMessage } from "../../infrastructure/__testing__/helpers";
import {
	ADDRESS,
	IP,
	MINUTE_MS,
	OTHER_ADDRESS,
	reauthenticationSetup as setup,
	SESSION_SECRET,
} from "../../infrastructure/__testing__/reauthentication";

describe("deleteAccount", () => {
	it("asks for the re-authentication check 11 minutes after sign-in, and deletes nothing", async () => {
		const { deleteAccount, accounts, account, sender } = await setup();

		expect(await deleteAccount(ADDRESS)).toStrictEqual({ status: "reauthentication-needed" });
		expect(await accounts.findById(account.id)).toStrictEqual(account);
		expect(sender.sent).toStrictEqual([]);
	});

	it("refuses any email but the account's, and deletes nothing", async () => {
		const { deleteAccount, accounts, account, sender, clock } = await setup();
		clock.advance(-2 * MINUTE_MS);

		expect(await deleteAccount(OTHER_ADDRESS)).toStrictEqual({ status: "wrong-email" });
		expect(await deleteAccount("")).toStrictEqual({ status: "wrong-email" });
		expect(await deleteAccount("ane")).toStrictEqual({ status: "wrong-email" });
		expect(await accounts.findById(account.id)).toStrictEqual(account);
		expect(sender.sent).toStrictEqual([]);
	});

	it("deletes the account with its sessions and challenges, and says goodbye", async () => {
		const { deleteAccount, accounts, account, sessions, challenges, sender, clock, hasher } =
			await setup();
		clock.advance(-2 * MINUTE_MS);
		const other = Session.create({
			id: uuidv7(),
			idHash: await hasher.hashToken("ane-phone-secret"),
			accountId: account.id,
			now: clock.now(),
		});
		await sessions.save(other);
		await accounts.seed(OTHER_ADDRESS);

		expect(await deleteAccount(" ANE@Kode.EUS ")).toStrictEqual({ status: "deleted" });

		expect(await accounts.findById(account.id)).toBeUndefined();
		expect(await accounts.findByEmail(OTHER_ADDRESS)).toBeDefined();
		expect(sessions.all.filter(({ accountId }) => accountId === account.id)).toStrictEqual([]);
		expect(challenges.all.filter(({ accountId }) => accountId === account.id)).toStrictEqual(
			[],
		);
		expect(sender.sent).toStrictEqual([{ kind: "goodbye", to: ADDRESS }]);
	});

	it("deletes a pending code sent for the account, so it can't be used", async () => {
		const { deleteAccount, askChange, challenges } = await setup();
		const pending = await askChange();

		expect(await deleteAccount(ADDRESS)).toStrictEqual({ status: "deleted" });
		expect(await challenges.findById(pending.challengeId)).toBeUndefined();
	});

	it("goes on once the re-authentication check passed", async () => {
		const { deleteAccount, ask, complete, accounts, account } = await setup();
		const check = await ask();
		await complete(check.challengeId, check.code);

		expect(await deleteAccount(ADDRESS)).toStrictEqual({ status: "deleted" });
		expect(await accounts.findById(account.id)).toBeUndefined();
	});

	it("deletes nothing for a browser that isn't signed in", async () => {
		const { deleteAccount, accounts, account, clock } = await setup();
		clock.advance(-2 * MINUTE_MS);

		expect(await deleteAccount(ADDRESS, "unknown-secret")).toStrictEqual({
			status: "signed-out",
		});
		expect(await accounts.findById(account.id)).toStrictEqual(account);
	});

	it("still deletes when the goodbye email can't be sent, and logs why", async () => {
		const { deleteAccount, accounts, account, sender, logger, clock } = await setup();
		clock.advance(-2 * MINUTE_MS);
		sender.failWith("E_DELIVERY_FAILED");

		expect(await deleteAccount(ADDRESS)).toStrictEqual({ status: "deleted" });
		expect(await accounts.findById(account.id)).toBeUndefined();
		expect(logger.entries).toContainEqual({
			event: "accounts.send_email",
			outcome: "failed",
			code: "E_DELIVERY_FAILED",
		});
	});

	it("lets the address sign up again, as a new account", async () => {
		const {
			deleteAccount,
			requestSignUp,
			completeChallengeByCode,
			accounts,
			account,
			sender,
			clock,
		} = await setup();
		clock.advance(-2 * MINUTE_MS);
		await deleteAccount(ADDRESS);
		sender.sent.length = 0;

		const request = await requestSignUp.execute({
			email: ADDRESS,
			botToken: PASSING_BOT_TOKEN,
			ip: IP,
		});
		const message = onlyMessage(sender);
		const completion = await completeChallengeByCode.execute({
			challengeId: challengeIdOf(request),
			code: codeOf(message),
			ip: IP,
		});

		expect(message.kind).toBe("sign-up");
		expect(completion).toMatchObject({ status: "signed-in" });
		const again = await accounts.findByEmail(ADDRESS);
		expect(again).toBeDefined();
		expect(again?.id).not.toBe(account.id);
	});

	it("logs its outcome, and neither the address nor the session secret", async () => {
		const { deleteAccount, logger, clock } = await setup();
		clock.advance(-2 * MINUTE_MS);

		await deleteAccount(ADDRESS);

		expect(logger.entries).toStrictEqual([
			{ event: "accounts.delete_account", outcome: "deleted", durationMs: 0 },
		]);
		const logged = JSON.stringify(logger.entries);
		expect(logged).not.toContain("ane");
		expect(logged).not.toContain(SESSION_SECRET);
	});
});
