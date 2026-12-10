import { describe, expect, it } from "vitest";

import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import type { AccountDeleted } from "../../domain/domain-event";
import { InProcessEventPublisher } from "../in-process-event-publisher";

const DELETED: AccountDeleted = {
	type: "account.deleted",
	accountId: "0193a1b2-0000-7000-8000-0000000000aa",
	occurredAt: new Date("2026-12-10T10:00:00.000Z"),
};

/** A handler that notes its name, after a tick, so one that isn't awaited would note it late. */
function noting(name: string, calls: string[]) {
	return async (event: AccountDeleted) => {
		await new Promise((resolve) => {
			setTimeout(resolve, 1);
		});
		calls.push(`${name} ${event.accountId}`);
	};
}

describe("InProcessEventPublisher", () => {
	it("awaits each handler of the event, one after the other, in order", async () => {
		const calls: string[] = [];
		const publisher = new InProcessEventPublisher(
			{ "account.deleted": [noting("first", calls), noting("second", calls)] },
			new InMemoryLogger(),
		);

		await publisher.publish([DELETED]);

		expect(calls).toEqual([`first ${DELETED.accountId}`, `second ${DELETED.accountId}`]);
	});

	it("logs a handler that fails, runs the next one, and doesn't throw", async () => {
		const calls: string[] = [];
		const logger = new InMemoryLogger();
		const publisher = new InProcessEventPublisher(
			{
				"account.deleted": [
					async () => await Promise.reject(new Error("KV is unavailable")),
					noting("next", calls),
				],
			},
			logger,
		);

		await expect(publisher.publish([DELETED])).resolves.toBeUndefined();

		expect(calls).toEqual([`next ${DELETED.accountId}`]);
		expect(logger.entries).toStrictEqual([
			{ event: "events.handle_event", outcome: "failed", reason: "account.deleted" },
		]);
	});

	it("publishes an event nobody handles, and nothing for no events", async () => {
		const logger = new InMemoryLogger();
		const publisher = new InProcessEventPublisher({}, logger);

		await expect(publisher.publish([DELETED])).resolves.toBeUndefined();
		await expect(publisher.publish([])).resolves.toBeUndefined();
		expect(logger.entries).toStrictEqual([]);
	});
});
