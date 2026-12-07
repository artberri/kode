import { describe, expect, it } from "vitest";

import { uuidv7 } from "@/shared/db/uuidv7";

import { EmailChallenge } from "../../domain/email-challenge";
import { signInDependencies } from "../../infrastructure/__testing__/dependencies";
import { emailAddress } from "../../infrastructure/__testing__/helpers";
import { DeleteExpiredChallenges } from "../delete-expired-challenges";

const NOW = new Date("2026-12-02T03:00:00Z");
const HOUR_MS = 60 * 60 * 1000;

/** A sign-up challenge made `hoursAgo` hours before the job runs. */
function challengeMade(hoursAgo: number, address: string): EmailChallenge {
	return EmailChallenge.create({
		id: uuidv7(),
		purpose: "sign-up",
		accountId: null,
		email: emailAddress(address),
		codeHmac: "c".repeat(64),
		now: new Date(NOW.getTime() - hoursAgo * HOUR_MS),
	});
}

async function setup() {
	const dependencies = signInDependencies(NOW);
	const recent = challengeMade(23, "ane@kode.eus");
	const old = challengeMade(25, "jon@kode.eus");
	await dependencies.challenges.save(recent);
	await dependencies.challenges.save(old);
	const command = new DeleteExpiredChallenges(
		dependencies.challenges,
		dependencies.clock,
		dependencies.logger,
	);
	return { ...dependencies, recent, old, command };
}

describe("deleteExpiredChallenges", () => {
	it("deletes the challenges made more than a day ago, address and all, and keeps the newer ones", async () => {
		const { challenges, recent, command } = await setup();

		expect(await command.execute()).toStrictEqual({ status: "deleted", count: 1 });

		expect(challenges.all).toStrictEqual([recent]);
	});

	it("logs one line with how many it deleted", async () => {
		const { logger, command } = await setup();

		await command.execute();

		expect(logger.entries).toStrictEqual([
			{
				event: "accounts.delete_expired_challenges",
				outcome: "deleted",
				durationMs: 0,
				count: 1,
			},
		]);
	});
});
