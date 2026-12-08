import { describe, expect, it } from "vitest";

import { signInDependencies } from "../../infrastructure/__testing__/dependencies";
import { PASSING_BOT_TOKEN } from "../../infrastructure/__testing__/fake-bot-check";
import { emailAddress } from "../../infrastructure/__testing__/helpers";
import { signInUseCases } from "../../infrastructure/__testing__/use-cases";

// The limits both request use cases share, through their gate: RequestSignUp and RequestSignIn.

const NOW = new Date("2026-12-01T10:00:00Z");
const ADDRESS = emailAddress("ane@kode.eus");
const IP = "203.0.113.7";
const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;

type Kind = "sign-up" | "sign-in";

const EVENTS = {
	"sign-up": "accounts.request_sign_up",
	"sign-in": "accounts.request_sign_in",
} as const;

function setup() {
	const dependencies = signInDependencies(NOW);
	const useCases = signInUseCases(dependencies);
	const request = async (
		kind: Kind,
		{
			email = ADDRESS,
			ip = IP,
			botToken = PASSING_BOT_TOKEN,
		}: { readonly email?: string; readonly ip?: string; readonly botToken?: string } = {},
	) =>
		await (kind === "sign-up" ? useCases.requestSignUp : useCases.requestSignIn).execute({
			email,
			botToken,
			termsAccepted: true,
			ip,
		});
	/** `count` requests from `ip`, one after another, each for its own address. */
	const requestsFrom = async (kind: Kind, ip: string, count: number) => {
		for (let index = 0; index < count; index += 1) {
			// oxlint-disable-next-line no-await-in-loop -- one after another, as a person would post
			await request(kind, { email: `person${String(index)}@kode.eus`, ip });
		}
	};
	return { ...dependencies, request, requestsFrom };
}

describe.each([
	["sign-up", "sign-in"],
	["sign-in", "sign-up"],
] as const)("%s request, per IP", (kind, otherKind) => {
	it("refuses the 6th request in a minute from one IP, sending nothing, and allows one a minute later", async () => {
		const { request, requestsFrom, sender, challenges, clock } = setup();
		await requestsFrom(kind, IP, 5);
		clock.advance(59 * SECOND_MS);

		expect(await request(kind)).toStrictEqual({ status: "rate-limited" });
		expect(sender.sent).toHaveLength(5);
		expect(challenges.all.map((challenge) => challenge.email)).not.toContain(ADDRESS);

		clock.advance(SECOND_MS);
		expect((await request(kind)).status).toBe("sent");
	});

	it("counts the IPv6 addresses of one /64 together, and another /64 apart", async () => {
		const { request, requestsFrom } = setup();
		await requestsFrom(kind, "2001:db8:1:2::1", 5);

		expect(await request(kind, { ip: "2001:db8:1:2:ffff::9" })).toStrictEqual({
			status: "rate-limited",
		});
		expect((await request(kind, { ip: "2001:db8:1:3::1" })).status).toBe("sent");
	});

	it("counts both forms together", async () => {
		const { request, requestsFrom } = setup();
		await requestsFrom(otherKind, IP, 5);

		expect(await request(kind)).toStrictEqual({ status: "rate-limited" });
	});

	it("refuses the same way whether the address has an account or not", async () => {
		const withAccount = setup();
		const without = setup();
		await withAccount.accounts.seed(ADDRESS);
		await withAccount.requestsFrom(kind, IP, 5);
		await without.requestsFrom(kind, IP, 5);

		expect(await withAccount.request(kind)).toStrictEqual(await without.request(kind));
	});

	it("refuses before the bot check, so a flood costs no call to Cloudflare", async () => {
		const { request, requestsFrom, botCheck } = setup();
		await requestsFrom(kind, IP, 5);
		botCheck.checked.length = 0;

		await request(kind);

		expect(botCheck.checked).toStrictEqual([]);
	});

	it("logs why it refused, and not the IP", async () => {
		const { request, requestsFrom, logger } = setup();
		await requestsFrom(kind, IP, 5);
		logger.entries.length = 0;

		await request(kind);

		expect(logger.entries).toStrictEqual([
			{ event: "accounts.check_rate_limit", outcome: "refused", reason: "rate-limit-ip" },
			{ event: EVENTS[kind], outcome: "rate-limited", durationMs: 0 },
		]);
		expect(JSON.stringify(logger.entries)).not.toContain(IP);
	});
});

describe.each([
	["sign-up", "sign-in"],
	["sign-in", "sign-up"],
] as const)("%s request, per address", (kind, otherKind) => {
	/** A request from an IP of its own, so only the address's limit can refuse it. */
	let nextIp = 0;
	function fromNewIp() {
		nextIp += 1;
		return `198.51.100.${String(nextIp)}`;
	}

	it("refuses the 4th request for one address in 15 minutes, from either form, and allows one after", async () => {
		const { request, sender, clock } = setup();
		await request(kind, { ip: fromNewIp() });
		await request(otherKind, { ip: fromNewIp() });
		await request(kind, { ip: fromNewIp() });
		clock.advance(15 * MINUTE_MS - SECOND_MS);

		expect(await request(otherKind, { ip: fromNewIp() })).toStrictEqual({
			status: "rate-limited",
		});
		expect(sender.sent).toHaveLength(3);

		clock.advance(SECOND_MS);
		expect((await request(otherKind, { ip: fromNewIp() })).status).toBe("sent");
	});

	it("refuses the 11th request for one address in a day", async () => {
		const { request, clock } = setup();
		for (let index = 0; index < 10; index += 1) {
			// oxlint-disable-next-line no-await-in-loop -- one after another, a quarter of an hour apart
			expect((await request(kind, { ip: fromNewIp() })).status).toBe("sent");
			clock.advance(15 * MINUTE_MS);
		}

		expect(await request(kind, { ip: fromNewIp() })).toStrictEqual({ status: "rate-limited" });
	});

	it("leaves other addresses alone", async () => {
		const { request } = setup();
		for (let index = 0; index < 3; index += 1) {
			// oxlint-disable-next-line no-await-in-loop -- one after another, as a person would post
			await request(kind, { ip: fromNewIp() });
		}

		expect((await request(kind, { email: "jon@kode.eus", ip: fromNewIp() })).status).toBe(
			"sent",
		);
	});

	it("refuses the same way whether the address has an account or not, and sends nothing", async () => {
		const withAccount = setup();
		const without = setup();
		await withAccount.accounts.seed(ADDRESS);
		for (const { request } of [withAccount, without]) {
			for (let index = 0; index < 3; index += 1) {
				// oxlint-disable-next-line no-await-in-loop -- one after another, as a person would post
				await request(kind, { ip: fromNewIp() });
			}
		}

		expect(await withAccount.request(kind, { ip: fromNewIp() })).toStrictEqual(
			await without.request(kind, { ip: fromNewIp() }),
		);
		expect(withAccount.sender.sent).toHaveLength(3);
		expect(without.sender.sent).toHaveLength(3);
	});

	it("counts no request the bot check turned away, so no one can use up another's address", async () => {
		const { request } = setup();
		for (let index = 0; index < 3; index += 1) {
			// oxlint-disable-next-line no-await-in-loop -- one after another, as a bot would post
			await request(kind, { ip: fromNewIp(), botToken: "forged-token" });
		}

		expect((await request(kind, { ip: fromNewIp() })).status).toBe("sent");
	});

	it("counts no refused request, so trying again doesn't push the wait further", async () => {
		const { request, clock } = setup();
		for (let index = 0; index < 3; index += 1) {
			// oxlint-disable-next-line no-await-in-loop -- one after another, as a person would post
			await request(kind, { ip: fromNewIp() });
		}
		clock.advance(10 * MINUTE_MS);
		await request(kind, { ip: fromNewIp() });
		clock.advance(5 * MINUTE_MS);

		expect((await request(kind, { ip: fromNewIp() })).status).toBe("sent");
	});

	it("logs why it refused, and not the address", async () => {
		const { request, logger } = setup();
		for (let index = 0; index < 3; index += 1) {
			// oxlint-disable-next-line no-await-in-loop -- one after another, as a person would post
			await request(kind, { ip: fromNewIp() });
		}
		logger.entries.length = 0;

		await request(kind, { ip: fromNewIp() });

		expect(logger.entries).toStrictEqual([
			{
				event: "accounts.check_rate_limit",
				outcome: "refused",
				reason: "rate-limit-address",
			},
			{ event: EVENTS[kind], outcome: "rate-limited", durationMs: 0 },
		]);
		expect(JSON.stringify(logger.entries)).not.toContain("ane");
	});

	it("keeps no address as it was typed, only a keyed hash of it", async () => {
		const { request, requestLog } = setup();

		await request(kind, { ip: fromNewIp() });

		expect(JSON.stringify(requestLog.all)).not.toContain("ane");
		expect(requestLog.all.map(({ requestedAt }) => requestedAt)).toStrictEqual([NOW]);
		expect(requestLog.all[0]?.addressKey).toMatch(/^[\da-f]{64}$/u);
	});
});
