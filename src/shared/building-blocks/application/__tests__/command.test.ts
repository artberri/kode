import { describe, expect, it } from "vitest";

import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import { FixedClock } from "../../infrastructure/__testing__/fixed-clock";
import { Command } from "../command";

interface Order {
	readonly takes: number;
	readonly fails?: Error;
}

/** A command that takes as long as it's told on the fixed clock, then answers or throws. */
class PlaceOrder extends Command<Order, { readonly status: "placed" }> {
	protected readonly event = "orders.place_order";
	readonly #clock: FixedClock;

	constructor(logger: InMemoryLogger, clock: FixedClock) {
		super(logger, clock);
		this.#clock = clock;
	}

	protected async handle({ takes, fails }: Order): Promise<{ readonly status: "placed" }> {
		await Promise.resolve();
		this.#clock.advance(takes);
		if (fails !== undefined) {
			throw fails;
		}
		return { status: "placed" };
	}
}

function setup() {
	const logger = new InMemoryLogger();
	const command = new PlaceOrder(logger, new FixedClock(new Date("2026-12-01T10:00:00Z")));
	return { logger, command };
}

describe("Command", () => {
	it("answers what it handled and logs one line with its status and how long it took", async () => {
		const { logger, command } = setup();

		expect(await command.execute({ takes: 42 })).toStrictEqual({ status: "placed" });
		expect(logger.entries).toStrictEqual([
			{ event: "orders.place_order", outcome: "placed", durationMs: 42 },
		]);
	});

	it("logs a throw as an error with the error's kind only, and lets it reach the caller", async () => {
		const { logger, command } = setup();
		const failure = new TypeError("someone@example.com is not here");

		await expect(command.execute({ takes: 7, fails: failure })).rejects.toBe(failure);
		expect(logger.entries).toStrictEqual([
			{ event: "orders.place_order", outcome: "error", durationMs: 7, reason: "TypeError" },
		]);
	});
});
