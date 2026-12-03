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
import { RequestSignIn } from "../request-sign-in";

const NOW = new Date("2026-12-01T10:00:00Z");
const ADDRESS = emailAddress("ane@kode.eus");
const CONFIRM_LINK = /^\/hasi-saioa\/egiaztatu\?token=[\w-]{43}$/u;
const SIX_DIGITS = /^\d{6}$/u;

function setup() {
	const dependencies = requestDependencies(NOW);
	const { accounts, challenges, sender, hasher, clock, logger } = dependencies;
	const useCase = new RequestSignIn(accounts, challenges, sender, hasher, clock, logger);
	const request = async (email: string = ADDRESS) => await useCase.execute({ email });
	return { ...dependencies, request };
}

describe("requestSignIn", () => {
	it("sends an address that has an account a sign-in email with a link and a 6-digit code", async () => {
		const { request, sender, challenges, accounts } = setup();
		const account = await accounts.seed(ADDRESS);

		const result = await request();

		const message = onlyMessage(sender);
		const challenge = onlyChallenge(challenges);
		expect(result).toStrictEqual({ status: "sent", challengeId: challenge.id });
		expect([message.kind, message.to]).toStrictEqual(["sign-in", ADDRESS]);
		expect(message.link).toMatch(CONFIRM_LINK);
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
			{ kind: "no-account", to: ADDRESS, link: "/izena-eman" },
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
		accounts.delete(account.id);

		await request();

		expect(challenges.all).toStrictEqual([]);
	});

	it("stores only the token's hash and the code's HMAC", async () => {
		const { request, sender, challenges, accounts } = setup();
		await accounts.seed(ADDRESS);

		await request();

		const message = onlyMessage(sender);
		const stored = JSON.stringify(onlyChallenge(challenges));
		expect(stored).not.toContain(tokenOf(message));
		expect(stored).not.toContain(`"${codeOf(message)}"`);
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

	it("logs the command and the provider's error code, and no address, token or code", async () => {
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
		expect(logged).not.toContain(tokenOf(message));
		expect(logged).not.toContain(codeOf(message));
	});
});
