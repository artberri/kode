import { FixedClock } from "@/shared/building-blocks/infrastructure/fixed-clock";
import { InMemoryLogger } from "@/shared/observability/infrastructure/in-memory-logger";

import type { EmailMessage } from "../application/email-sender";
import type { RequestDependencies } from "../application/request";
import { type EmailAddress, parseEmailAddress } from "../domain/email-address";
import { InMemoryAccountRepository } from "./in-memory-account-repository";
import { InMemoryEmailChallengeRepository } from "./in-memory-email-challenge-repository";
import { InMemoryEmailSender } from "./in-memory-email-sender";
import { InMemorySessionRepository } from "./in-memory-session-repository";
import { WebCryptoSecretHasher } from "./web-crypto-secret-hasher";

// Helpers for the accounts slice's tests: the fakes wired together, and readers that fail loudly
// instead of branching inside a test.

export const APP_ORIGIN = "https://app.kode.eus";

/** An address the tests know is valid. */
export function emailAddress(input: string): EmailAddress {
	const address = parseEmailAddress(input);
	if (address === undefined) {
		throw new Error(`${input} is not an email address`);
	}
	return address;
}

/** Every fake a request use case needs, with the clock at `now`. */
export function requestDependencies(now: Date) {
	return {
		accounts: new InMemoryAccountRepository(),
		challenges: new InMemoryEmailChallengeRepository(),
		sender: new InMemoryEmailSender(),
		clock: new FixedClock(now),
		hasher: new WebCryptoSecretHasher("test-secret"),
		logger: new InMemoryLogger(),
	} satisfies RequestDependencies;
}

/** Every fake the request, completion and session use cases need, sharing one clock at `now`. */
export function signInDependencies(now: Date) {
	return {
		...requestDependencies(now),
		sessions: new InMemorySessionRepository(),
	};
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

/** The token in a message's link. */
export function tokenOf(message: EmailMessage): string {
	const token = new URL(message.link).searchParams.get("token");
	if (token === null) {
		throw new Error("The message's link holds no token");
	}
	return token;
}

/** The code a message carries. */
export function codeOf(message: EmailMessage): string {
	if (message.kind === "no-account") {
		throw new Error("A no-account message carries no code");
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
