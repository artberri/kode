import { describe, expect, it } from "vitest";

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
import { RequestSignIn } from "../request-sign-in";

const NOW = new Date("2026-12-01T10:00:00Z");
const ADDRESS = emailAddress("ane@kode.eus");
const SIX_DIGITS = /^\d{6}$/u;
const IP = "203.0.113.7";

function setup() {
	const dependencies = requestDependencies(NOW);
	const { accounts, challenges, sender, hasher, clock, logger } = dependencies;
	const useCase = new RequestSignIn(
		accounts,
		challenges,
		sender,
		hasher,
		requestGate(dependencies),
		clock,
		logger,
	);
	const request = async (email: string = ADDRESS, botToken: string = PASSING_BOT_TOKEN) =>
		await useCase.execute({ email, botToken, ip: IP });
	return { ...dependencies, request };
}

describe("requestSignIn", () => {
	it("sends an address that has an account a sign-in email with a 6-digit code and no link", async () => {
		const { request, sender, challenges, accounts } = setup();
		const account = await accounts.seed(ADDRESS);

		const result = await request();

		const message = onlyMessage(sender);
		const challenge = onlyChallenge(challenges);
		expect(result).toStrictEqual({ status: "sent", challengeId: challenge.id });
		expect([message.kind, message.to]).toStrictEqual(["sign-in", ADDRESS]);
		expect(message).not.toHaveProperty("link");
		expect(codeOf(message)).toMatch(SIX_DIGITS);
		expect(challenge).toMatchObject({
			purpose: "sign-in",
			email: ADDRESS,
			accountId: account.id,
			guesses: 0,
			expiresAt: new Date("2026-12-01T10:15:00Z"),
		});
	});

	it("tells an address with no account so, with a link to sign up and no code", async () => {
		const { request, sender, challenges } = setup();

		await request();

		expect(sender.sent).toStrictEqual([
			{ kind: "no-account", to: ADDRESS, link: "/sortu-kontua" },
		]);
		expect(challenges.all).toStrictEqual([]);
	});

	it("answers the same sent, with a challenge id, for every account state", async () => {
		const withoutAccount = setup();
		const withAccount = setup();
		await withAccount.accounts.seed(ADDRESS);

		const answers = [await withoutAccount.request(), await withAccount.request()];

		expect(answers.map((answer) => Object.keys(answer).toSorted())).toStrictEqual([
			["challengeId", "status"],
			["challengeId", "status"],
		]);
		expect(answers.map((answer) => challengeIdOf(answer))).toStrictEqual([
			expect.stringMatching(/^[\da-f-]{36}$/u),
			onlyChallenge(withAccount.challenges).id,
		]);
	});

	it("trims and lowercases the address before anything else", async () => {
		const { request, sender, accounts } = setup();
		await accounts.seed(ADDRESS);

		await request(" ANE@kode.eus\t");

		const message = onlyMessage(sender);
		expect([message.kind, message.to]).toStrictEqual(["sign-in", ADDRESS]);
	});

	it.each(["", "ane@", "a b@kode.eus", "iñaki@kode.eus"])(
		"refuses %j before any email is sent",
		async (email) => {
			const { request, sender } = setup();

			expect(await request(email)).toStrictEqual({ status: "invalid-email" });

			expect(sender.sent).toStrictEqual([]);
		},
	);

	it("voids every earlier challenge for the address with a new request", async () => {
		const { request, challenges, accounts } = setup();
		await accounts.seed(ADDRESS);
		await request();

		const latest = await request();

		expect(onlyChallenge(challenges).id).toBe(challengeIdOf(latest));
	});

	it("voids them too when the address no longer has an account", async () => {
		const { request, challenges, accounts } = setup();
		const account = await accounts.seed(ADDRESS);
		await request();
		await accounts.delete(account.id);

		await request();

		expect(challenges.all).toStrictEqual([]);
	});

	it("stores only the code's HMAC, and no token at all", async () => {
		const { request, sender, challenges, accounts } = setup();
		await accounts.seed(ADDRESS);

		await request();

		const message = onlyMessage(sender);
		const challenge = onlyChallenge(challenges);
		expect(JSON.stringify(challenge)).not.toContain(`"${codeOf(message)}"`);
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
	});

	it("answers send-failed when the email can't be sent, whatever the account state", async () => {
		const withoutAccount = setup();
		const withAccount = setup();
		await withAccount.accounts.seed(ADDRESS);
		withoutAccount.sender.failWith("E_SUPPRESSED");
		withAccount.sender.failWith("E_SUPPRESSED");

		expect(await withoutAccount.request()).toStrictEqual({ status: "send-failed" });
		expect(await withAccount.request()).toStrictEqual({ status: "send-failed" });
	});

	it("logs the command and the provider's error code, and no address or code", async () => {
		const { request, sender, logger, accounts } = setup();
		await accounts.seed(ADDRESS);
		await request();
		sender.failWith("E_SUPPRESSED");

		await request();

		const message = onlyMessage(sender);
		const logged = JSON.stringify(logger.entries);
		expect(logger.entries).toStrictEqual([
			{ event: "accounts.request_sign_in", outcome: "sent", durationMs: 0 },
			{ event: "accounts.send_email", outcome: "failed", code: "E_SUPPRESSED" },
			{ event: "accounts.request_sign_in", outcome: "send-failed", durationMs: 0 },
		]);
		expect(logged).not.toContain("kode.eus");
		expect(logged).not.toContain(codeOf(message));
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
		const { request, challenges, accounts } = setup();
		await accounts.seed(ADDRESS);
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
			{ event: "accounts.request_sign_in", outcome: "bot-check-failed", durationMs: 0 },
		]);
		expect(JSON.stringify(logger.entries)).not.toContain(IP);
	});
});
