import { describe, expect, it } from "vitest";

import { emailAddress } from "../../__testing__/helpers";
import { ADDRESS, signInHandlers } from "../../__testing__/sign-in-handlers";

// The sign-up form's terms checkbox, as `handleRequest` reads it (plan 08, B3 and B6).

const NOW = new Date("2026-12-09T10:00:00Z");

describe("the terms checkbox", () => {
	it("sign-up: says the terms must be accepted for a new address, keeps what was typed, and sends nothing", async () => {
		const { request, sender, challenges } = signInHandlers(NOW);

		const { result, cookies } = await request("sign-up", ADDRESS, { termsAccepted: false });

		expect(result).toStrictEqual({ status: "terms-not-accepted", email: ADDRESS });
		expect(cookies.written).toStrictEqual([]);
		expect(sender.sent).toStrictEqual([]);
		expect(challenges.all).toStrictEqual([]);
	});

	it("sign-up: says the same for an address that has an account, and sends nothing", async () => {
		const { request, accounts, sender, challenges } = signInHandlers(NOW);
		await accounts.seed(emailAddress(ADDRESS));

		const { result, cookies } = await request("sign-up", ADDRESS, { termsAccepted: false });

		expect(result).toStrictEqual({ status: "terms-not-accepted", email: ADDRESS });
		expect(cookies.written).toStrictEqual([]);
		expect(sender.sent).toStrictEqual([]);
		expect(challenges.all).toStrictEqual([]);
	});

	it("sign-up: goes on with the box ticked", async () => {
		const { request } = signInHandlers(NOW);

		const { result } = await request("sign-up", ADDRESS, { termsAccepted: true });

		expect(result).toStrictEqual({ status: "sent", redirectTo: "/hasi-saioa/kodea" });
	});

	it("sign-in: asks for no terms", async () => {
		const { request, accounts } = signInHandlers(NOW);
		await accounts.seed(emailAddress(ADDRESS));

		const { result } = await request("sign-in", ADDRESS, { termsAccepted: false });

		expect(result).toStrictEqual({ status: "sent", redirectTo: "/hasi-saioa/kodea" });
	});
});
