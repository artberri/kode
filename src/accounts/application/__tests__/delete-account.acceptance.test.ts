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
		const { deleteWith, accounts, account, sender } = await setup();

		expect(await deleteWith(ADDRESS)).toStrictEqual({ status: "reauthentication-needed" });
		expect(await accounts.findById(account.id)).toStrictEqual(account);
		expect(sender.sent).toStrictEqual([]);
	});

	it("refuses any email but the account's, and deletes nothing", async () => {
		const { deleteWith, accounts, account, sender, clock } = await setup();
		clock.advance(-2 * MINUTE_MS);

		expect(await deleteWith(OTHER_ADDRESS)).toStrictEqual({ status: "wrong-email" });
		expect(await deleteWith("")).toStrictEqual({ status: "wrong-email" });
		expect(await deleteWith("ane")).toStrictEqual({ status: "wrong-email" });
		expect(await accounts.findById(account.id)).toStrictEqual(account);
		expect(sender.sent).toStrictEqual([]);
	});

	it("deletes the account with its sessions and challenges, and says goodbye", async () => {
		const { deleteWith, accounts, account, sessions, challenges, sender, clock, hasher } =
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

		expect(await deleteWith(" ANE@Kode.EUS ")).toStrictEqual({ status: "deleted" });

		expect(await accounts.findById(account.id)).toBeUndefined();
		expect(await accounts.findByEmail(OTHER_ADDRESS)).toBeDefined();
		expect(sessions.all.filter(({ accountId }) => accountId === account.id)).toStrictEqual([]);
		expect(challenges.all.filter(({ accountId }) => accountId === account.id)).toStrictEqual(
			[],
		);
		expect(sender.sent).toStrictEqual([{ kind: "goodbye", to: ADDRESS }]);
	});

	it("publishes account.deleted once the account is deleted", async () => {
		const { deleteWith, accounts, account, events, clock } = await setup();
		clock.advance(-2 * MINUTE_MS);
		const foundWhenPublished: unknown[] = [];
		events.whenPublished(async () => {
			foundWhenPublished.push(await accounts.findById(account.id));
		});

		expect(await deleteWith(ADDRESS)).toStrictEqual({ status: "deleted" });

		expect(events.published).toStrictEqual([
			{ type: "account.deleted", accountId: account.id, occurredAt: clock.now() },
		]);
		expect(foundWhenPublished).toStrictEqual([undefined]);
	});

	it.each([
		{
			name: "it needs the re-authentication check",
			minutesBack: 0,
			email: ADDRESS,
			secret: SESSION_SECRET,
		},
		{
			name: "the email is wrong",
			minutesBack: 2,
			email: OTHER_ADDRESS,
			secret: SESSION_SECRET,
		},
		{
			name: "the browser isn't signed in",
			minutesBack: 2,
			email: ADDRESS,
			secret: "unknown-secret",
		},
	])("publishes nothing when $name", async ({ minutesBack, email, secret }) => {
		const { deleteWith, events, clock } = await setup();
		clock.advance(-minutesBack * MINUTE_MS);

		expect(await deleteWith(email, secret)).not.toStrictEqual({ status: "deleted" });
		expect(events.published).toStrictEqual([]);
	});

	it("deletes a pending code sent for the account, so it can't be used", async () => {
		const { deleteWith, askChange, challenges } = await setup();
		const pending = await askChange();

		expect(await deleteWith(ADDRESS)).toStrictEqual({ status: "deleted" });
		expect(await challenges.findById(pending.challengeId)).toBeUndefined();
	});

	it("goes on once the re-authentication check passed", async () => {
		const { deleteWith, ask, complete, accounts, account } = await setup();
		const check = await ask();
		await complete(check.challengeId, check.code);

		expect(await deleteWith(ADDRESS)).toStrictEqual({ status: "deleted" });
		expect(await accounts.findById(account.id)).toBeUndefined();
	});

	it("deletes nothing for a browser that isn't signed in", async () => {
		const { deleteWith, accounts, account, clock } = await setup();
		clock.advance(-2 * MINUTE_MS);

		expect(await deleteWith(ADDRESS, "unknown-secret")).toStrictEqual({
			status: "signed-out",
		});
		expect(await accounts.findById(account.id)).toStrictEqual(account);
	});

	it("still deletes when the goodbye email can't be sent, and logs why", async () => {
		const { deleteWith, accounts, account, sender, logger, clock } = await setup();
		clock.advance(-2 * MINUTE_MS);
		sender.failWith("E_DELIVERY_FAILED");

		expect(await deleteWith(ADDRESS)).toStrictEqual({ status: "deleted" });
		expect(await accounts.findById(account.id)).toBeUndefined();
		expect(logger.entries).toContainEqual({
			event: "accounts.send_email",
			outcome: "failed",
			code: "E_DELIVERY_FAILED",
		});
	});

	it("lets the address sign up again, as a new account", async () => {
		const {
			deleteWith,
			requestSignUp,
			completeChallengeByCode,
			accounts,
			account,
			sender,
			clock,
		} = await setup();
		clock.advance(-2 * MINUTE_MS);
		await deleteWith(ADDRESS);
		sender.sent.length = 0;

		const request = await requestSignUp.execute({
			email: ADDRESS,
			botToken: PASSING_BOT_TOKEN,
			termsAccepted: true,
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
		const { deleteWith, logger, clock } = await setup();
		clock.advance(-2 * MINUTE_MS);

		await deleteWith(ADDRESS);

		expect(logger.entries).toStrictEqual([
			{ event: "accounts.delete_account", outcome: "deleted", durationMs: 0 },
		]);
		const logged = JSON.stringify(logger.entries);
		expect(logged).not.toContain("ane");
		expect(logged).not.toContain(SESSION_SECRET);
	});
});
