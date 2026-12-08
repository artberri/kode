import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BotToken } from "../bot-token";

describe("BotToken", () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("gives the token at once when the challenge has already passed", async () => {
		const token = new BotToken();
		token.set("the-token");

		expect(await token.wait(1000)).toBe("the-token");
	});

	it("waits for a challenge still running, and gives its token once it passes", async () => {
		const token = new BotToken();
		const waiting = token.wait(1000);

		vi.advanceTimersByTime(500);
		token.set("the-token");

		expect(await waiting).toBe("the-token");
	});

	it("gives no token when the challenge hasn't passed in time, so the server asks to try again", async () => {
		const token = new BotToken();
		const waiting = token.wait(1000);

		vi.advanceTimersByTime(1000);

		expect(await waiting).toBe("");
	});

	it("forgets a token once it is spent, expired or reset", async () => {
		const token = new BotToken();
		token.set("the-token");
		token.clear();
		const waiting = token.wait(1000);

		vi.advanceTimersByTime(1000);

		expect(await waiting).toBe("");
	});

	it("puts the token in a form under Turnstile's field name", async () => {
		const token = new BotToken();
		token.set("the-token");
		const form = new FormData();

		await token.addTo(form, 1000);

		expect(form.get("cf-turnstile-response")).toBe("the-token");
	});
});
