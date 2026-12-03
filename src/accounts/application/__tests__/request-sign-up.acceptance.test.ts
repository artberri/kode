import { describe, expect, it } from "vitest";

import {
	challengeIdOf,
	codeOf,
	emailAddress,
	onlyChallenge,
	onlyMessage,
	requestDependencies,
	tokenOf,
} from "../../infrastructure/__testing__/helpers";
import { RequestSignUp } from "../request-sign-up";

const NOW = new Date("2026-12-01T10:00:00Z");
const ADDRESS = emailAddress("ane@kode.eus");
const CONFIRM_LINK = /^\/hasi-saioa\/egiaztatu\?token=[\w-]{43}$/u;
const SIX_DIGITS = /^\d{6}$/u;

function setup() {
	const dependencies = requestDependencies(NOW);
	const { accounts, challenges, sender, hasher, clock, logger } = dependencies;
	const useCase = new RequestSignUp(accounts, challenges, sender, hasher, clock, logger);
	const request = async (email: string = ADDRESS) => await useCase.execute({ email });
	return { ...dependencies, request };
}

describe("requestSignUp", () => {
	it("sends an address with no account a sign-up email with a link and a 6-digit code", async () => {
		const { request, sender, challenges } = setup();

		const result = await request();

		const message = onlyMessage(sender);
		const challenge = onlyChallenge(challenges);
		expect(result).toStrictEqual({ status: "sent", challengeId: challenge.id });
		expect([message.kind, message.to]).toStrictEqual(["sign-up", ADDRESS]);
		expect(message.link).toMatch(CONFIRM_LINK);
		expect(codeOf(message)).toMatch(SIX_DIGITS);
		expect(challenge).toMatchObject({
			purpose: "sign-up",
			email: ADDRESS,
			accountId: null,
			guesses: 0,
			expiresAt: new Date("2026-12-01T10:15:00Z"),
		});
	});

	it("sends an address that has an account a sign-in email instead, with the same answer", async () => {
		const { request, sender, challenges, accounts } = setup();
		const account = await accounts.seed(ADDRESS);

		const result = await request();

		const message = onlyMessage(sender);
		const challenge = onlyChallenge(challenges);
		expect(result).toStrictEqual({ status: "sent", challengeId: challenge.id });
		expect([message.kind, message.to]).toStrictEqual(["sign-in-existing", ADDRESS]);
		expect(message.link).toMatch(CONFIRM_LINK);
		expect(codeOf(message)).toMatch(SIX_DIGITS);
		expect(challenge).toMatchObject({ purpose: "sign-in", accountId: account.id });
	});

	it("trims and lowercases the address before anything else", async () => {
		const { request, sender, accounts } = setup();
		await accounts.seed(ADDRESS);

		await request("  Ane@Kode.EUS ");

		const message = onlyMessage(sender);
		expect([message.kind, message.to]).toStrictEqual(["sign-in-existing", ADDRESS]);
	});

	it.each(["", "ane", "ane@kode", "iñaki@kode.eus"])(
		"refuses %j before any email is sent",
		async (email) => {
			const { request, sender, challenges } = setup();

			expect(await request(email)).toStrictEqual({ status: "invalid-email" });

			expect(sender.sent).toStrictEqual([]);
			expect(challenges.all).toStrictEqual([]);
		},
	);

	it("voids every earlier challenge for the address with a new request", async () => {
		const { request, challenges } = setup();
		await request();
		const other = await request("other@kode.eus");

		const latest = await request();

		expect(challenges.all.map((challenge) => [challenge.email, challenge.id])).toStrictEqual([
			["other@kode.eus", challengeIdOf(other)],
			[ADDRESS, challengeIdOf(latest)],
		]);
	});

	it("stores only the token's hash and the code's HMAC, never the token or the code", async () => {
		const { request, sender, challenges } = setup();

		await request();

		const message = onlyMessage(sender);
		const challenge = onlyChallenge(challenges);
		const stored = JSON.stringify(challenge);
		expect(stored).not.toContain(tokenOf(message));
		expect(stored).not.toContain(`"${codeOf(message)}"`);
		expect(challenge.tokenHash).toMatch(/^[\da-f]{64}$/u);
		expect(challenge.codeHmac).toMatch(/^[\da-f]{64}$/u);
	});

	it("answers send-failed when the email can't be sent, whatever the account state", async () => {
		const withoutAccount = setup();
		const withAccount = setup();
		await withAccount.accounts.seed(ADDRESS);
		withoutAccount.sender.failWith("E_DAILY_LIMIT");
		withAccount.sender.failWith("E_DAILY_LIMIT");

		expect(await withoutAccount.request()).toStrictEqual({ status: "send-failed" });
		expect(await withAccount.request()).toStrictEqual({ status: "send-failed" });

		expect(withoutAccount.logger.entries).toStrictEqual([
			{ event: "accounts.send_email", outcome: "failed", code: "E_DAILY_LIMIT" },
			{ event: "accounts.request_sign_up", outcome: "send-failed", durationMs: 0 },
		]);
	});

	it("logs one line for the command, and no address, token or code", async () => {
		const { request, sender, logger } = setup();

		await request();

		const message = onlyMessage(sender);
		const logged = JSON.stringify(logger.entries);
		expect(logger.entries).toStrictEqual([
			{ event: "accounts.request_sign_up", outcome: "sent", durationMs: 0 },
		]);
		expect(logged).not.toContain("kode.eus");
		expect(logged).not.toContain(tokenOf(message));
		expect(logged).not.toContain(codeOf(message));
	});
	it("fails the request whose challenge loses a race for the address, and emails only the winner", async () => {
		const { request, sender, challenges, logger } = setup();
		const raced: unknown[] = [];
		// A second request for the address saves its challenge just before this one does.
		challenges.beforeNextSave(async () => {
			raced.push(await request());
		});

		const result = await request();

		const challenge = onlyChallenge(challenges);
		expect(result).toStrictEqual({ status: "send-failed" });
		expect(raced).toStrictEqual([{ status: "sent", challengeId: challenge.id }]);
		expect(onlyMessage(sender).to).toBe(ADDRESS);
		expect(logger.entries).toContainEqual({
			event: "accounts.send_challenge",
			outcome: "failed",
			reason: "conflict",
		});
	});
});
