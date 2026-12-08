import type { EmailMessage } from "../../application/email-sender";
import { Account } from "../../domain/account";
import { type EmailAddress, parseEmailAddress } from "../../domain/email-address";
import { TERMS_VERSION } from "../../domain/terms";
import type { InMemoryEmailChallengeRepository } from "./in-memory-email-challenge-repository";
import type { InMemoryEmailSender } from "./in-memory-email-sender";

// Helpers for the accounts slice's tests: readers that fail loudly instead of branching inside a
// test. The fakes wired together are in `dependencies.ts`.

/** An address the tests know is valid. */
export function emailAddress(input: string): EmailAddress {
	const address = parseEmailAddress(input);
	if (address === undefined) {
		throw new Error(`${input} is not an email address`);
	}
	return address;
}

/** A new account for an address, created at `now` with the terms in force, as signing up makes it. */
export function newAccount(id: string, email: EmailAddress, now: Date): Account {
	return Account.create({ id, email, now, termsVersion: TERMS_VERSION });
}

/** The session id a completion answered with. */
export function sessionIdOf(result: {
	readonly status: string;
	readonly sessionId?: string;
}): string {
	if (result.sessionId === undefined) {
		throw new Error(`Expected a signed-in completion, got ${result.status}`);
	}
	return result.sessionId;
}

/** The one message the sender holds. */
export function onlyMessage(sender: InMemoryEmailSender): EmailMessage {
	const [message] = sender.sent;
	if (sender.sent.length !== 1 || message === undefined) {
		throw new Error(`Expected one sent message, got ${String(sender.sent.length)}`);
	}
	return message;
}

/** The one challenge the repository holds. */
export function onlyChallenge(challenges: InMemoryEmailChallengeRepository) {
	const [challenge] = challenges.all;
	if (challenges.all.length !== 1 || challenge === undefined) {
		throw new Error(`Expected one challenge, got ${String(challenges.all.length)}`);
	}
	return challenge;
}

/** The code a message carries. */
export function codeOf(message: EmailMessage): string {
	if (
		message.kind === "no-account" ||
		message.kind === "email-change-taken" ||
		message.kind === "goodbye"
	) {
		throw new Error(`A ${message.kind} message carries no code`);
	}
	return message.code;
}

/** The challenge id a request answered with. */
export function challengeIdOf(result: {
	readonly status: string;
	readonly challengeId?: string;
}): string {
	if (result.challengeId === undefined) {
		throw new Error(`Expected a sent request, got ${result.status}`);
	}
	return result.challengeId;
}
