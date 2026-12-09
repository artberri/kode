import { describe, expect, it } from "vitest";

import { TERMS_VERSION } from "../../domain/terms";
import { requestDependencies } from "../../infrastructure/__testing__/dependencies";
import { PASSING_BOT_TOKEN } from "../../infrastructure/__testing__/fake-bot-check";
import {
	challengeIdOf,
	codeOf,
	emailAddress,
	onlyChallenge,
	onlyMessage,
} from "../../infrastructure/__testing__/helpers";
import { requestGate } from "../../infrastructure/__testing__/use-cases";
import { RequestSignUp } from "../request-sign-up";

const NOW = new Date("2026-12-01T10:00:00Z");
const ADDRESS = emailAddress("ane@kode.eus");
const SIX_DIGITS = /^\d{6}$/u;
const IP = "203.0.113.7";

function setup() {
	const dependencies = requestDependencies(NOW);
	const { accounts, challenges, sender, hasher, clock, logger } = dependencies;
	const useCase = new RequestSignUp(
		accounts,
		challenges,
		sender,
		hasher,
		requestGate(dependencies),
		clock,
		logger,
	);
	const request = async (
		email: string = ADDRESS,
		botToken: string = PASSING_BOT_TOKEN,
		termsAccepted = true,
	) => await useCase.execute({ email, botToken, termsAccepted, ip: IP });
	return { ...dependencies, request };
}

describe("requestSignUp", () => {
	it("sends an address with no account a sign-up email with a 6-digit code and no link", async () => {
		const { request, sender, challenges } = setup();

		const result = await request();

		const message = onlyMessage(sender);
		const challenge = onlyChallenge(challenges);
		expect(result).toStrictEqual({ status: "sent", challengeId: challenge.id });
		expect([message.kind, message.to]).toStrictEqual(["sign-up", ADDRESS]);
		expect(message).not.toHaveProperty("link");
		expect(codeOf(message)).toMatch(SIX_DIGITS);
		expect(challenge).toMatchObject({
			purpose: "sign-up",
			email: ADDRESS,
			accountId: null,
			termsVersion: TERMS_VERSION,
			guesses: 0,
			expiresAt: new Date("2026-12-01T10:15:00Z"),
		});
	});

	it("sends nothing without the terms accepted, whatever the account state", async () => {
		const withoutAccount = setup();
		const withAccount = setup();
		await withAccount.accounts.seed(ADDRESS);

		expect(await withoutAccount.request(ADDRESS, PASSING_BOT_TOKEN, false)).toStrictEqual({
			status: "terms-not-accepted",
		});
		expect(await withAccount.request(ADDRESS, PASSING_BOT_TOKEN, false)).toStrictEqual({
			status: "terms-not-accepted",
		});

		for (const { sender, challenges, botCheck, requestLog } of [withoutAccount, withAccount]) {
			expect(sender.sent).toStrictEqual([]);
			expect(challenges.all).toStrictEqual([]);
			// Refused before the bot check and the limits, so it spends neither.
			expect(botCheck.checked).toStrictEqual([]);
			expect(requestLog.all).toStrictEqual([]);
		}
	});

	it("still says an invalid address is invalid without the terms accepted", async () => {
		const { request } = setup();

		expect(await request("ane@kode", PASSING_BOT_TOKEN, false)).toStrictEqual({
			status: "invalid-email",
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
		expect(message).not.toHaveProperty("link");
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

	it("stores only the code's HMAC, never the code, and no token at all", async () => {
		const { request, sender, challenges } = setup();

		await request();

		const message = onlyMessage(sender);
		const challenge = onlyChallenge(challenges);
		const stored = JSON.stringify(challenge);
		expect(stored).not.toContain(`"${codeOf(message)}"`);
		expect(Object.keys(challenge).toSorted()).toStrictEqual([
			"accountId",
			"codeHmac",
			"email",
			"expiresAt",
			"guesses",
			"id",
			"purpose",
			"termsVersion",
		]);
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

	it("logs one line for the command, and no address or code", async () => {
		const { request, sender, logger } = setup();

		await request();

		const message = onlyMessage(sender);
		const logged = JSON.stringify(logger.entries);
		expect(logger.entries).toStrictEqual([
			{ event: "accounts.request_sign_up", outcome: "sent", durationMs: 0 },
		]);
		expect(logged).not.toContain("kode.eus");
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

	it.each([
		["no token", ""],
		["a token Cloudflare rejects", "forged-token"],
	])(
		"sends nothing with %s, whatever the account state, and asks to try again",
		async (_, token) => {
			const withoutAccount = setup();
			const withAccount = setup();
			await withAccount.accounts.seed(ADDRESS);

			expect(await withoutAccount.request(ADDRESS, token)).toStrictEqual({
				status: "bot-check-failed",
			});
			expect(await withAccount.request(ADDRESS, token)).toStrictEqual({
				status: "bot-check-failed",
			});

			for (const { sender, challenges } of [withoutAccount, withAccount]) {
				expect(sender.sent).toStrictEqual([]);
				expect(challenges.all).toStrictEqual([]);
			}
		},
	);

	it("checks the token the form posted with the IP the request came from", async () => {
		const { request, botCheck } = setup();

		await request();

		expect(botCheck.checked).toStrictEqual([{ token: PASSING_BOT_TOKEN, ip: IP }]);
	});

	it("leaves an earlier challenge for the address alone when the bot check fails", async () => {
		const { request, challenges } = setup();
		const earlier = await request();

		await request(ADDRESS, "forged-token");

		expect(challenges.all.map((challenge) => challenge.id)).toStrictEqual([
			challengeIdOf(earlier),
		]);
	});

	it("logs why the bot check failed, with the provider's code, and no address or IP", async () => {
		const { request, logger } = setup();

		await request(ADDRESS, "forged-token");

		expect(logger.entries).toStrictEqual([
			{
				event: "accounts.check_bot",
				outcome: "failed",
				reason: "bot-check",
				code: "invalid-input-response",
			},
			{ event: "accounts.request_sign_up", outcome: "bot-check-failed", durationMs: 0 },
		]);
		expect(JSON.stringify(logger.entries)).not.toContain(IP);
	});
});
