import { uuidv7 } from "@/shared/db/uuidv7";

import { Account } from "../domain/account";
import type { EmailChallenge } from "../domain/email-challenge";
import { Session } from "../domain/session";
import type { AccountRepository } from "./account-repository";
import {
	type CompleteDependencies,
	type CompleteResult,
	failCompletion,
} from "./complete-challenge";
import { newSessionSecret } from "./random";

/**
 * The account a challenge signs in to: the one it was made for on sign-in, while it still holds the
 * address, and on sign-up the one the address got meanwhile, or a new one.
 */
async function accountFor(
	challenge: EmailChallenge,
	now: Date,
	accounts: AccountRepository,
): Promise<Account | "no-account" | "email-taken" | "no-terms"> {
	if (challenge.accountId !== null) {
		const account = await accounts.findById(challenge.accountId);
		return account?.email === challenge.email ? account : "no-account";
	}
	const existing = await accounts.findByEmail(challenge.email);
	if (existing !== undefined) {
		return existing;
	}
	// Every sign-up challenge carries the terms it accepted; one without them makes no account.
	if (challenge.termsVersion === null) {
		return "no-terms";
	}
	const account = Account.create({
		id: uuidv7(now.getTime()),
		email: challenge.email,
		now,
		termsVersion: challenge.termsVersion,
	});
	return (await accounts.save(account)).status === "saved" ? account : "email-taken";
}

/**
 * Finishes a challenge that was completed: uses it up, finds or creates its account, ends the
 * session the browser held, whichever account it was for, and starts a new one under a fresh id.
 */
export async function startSession(
	challenge: EmailChallenge,
	currentSessionId: string | undefined,
	{ challenges, accounts, sessions, hasher, clock, logger }: CompleteDependencies,
): Promise<CompleteResult> {
	if (challenge.purpose !== "sign-up" && challenge.purpose !== "sign-in") {
		return failCompletion("wrong-purpose", logger);
	}
	await challenges.delete(challenge.id);
	const now = clock.now();
	const account = await accountFor(challenge, now, accounts);
	if (!(account instanceof Account)) {
		return failCompletion(account, logger);
	}
	if (currentSessionId !== undefined) {
		const earlier = await sessions.findByIdHash(await hasher.hashToken(currentSessionId));
		if (earlier !== undefined) {
			await sessions.delete(earlier.id);
		}
	}
	const sessionId = newSessionSecret();
	await sessions.save(
		Session.create({
			id: uuidv7(now.getTime()),
			idHash: await hasher.hashToken(sessionId),
			accountId: account.id,
			now,
		}),
	);
	return { status: "signed-in", sessionId, accountId: account.id };
}
