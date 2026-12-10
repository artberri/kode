// oxlint-disable import/max-dependencies -- it wires one fake per port, so it grows with every port
import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { RecordingEventPublisher } from "@/shared/events/infrastructure/__testing__/recording-event-publisher";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import {
	CODE_GUESSES_PER_IP_PER_MINUTE,
	EMAIL_REQUESTS_PER_IP_PER_MINUTE,
} from "../../domain/rate-limits";
import { WebCryptoSecretHasher } from "../web-crypto-secret-hasher";
import { FakeBotCheck } from "./fake-bot-check";
import { InMemoryAccountRepository } from "./in-memory-account-repository";
import { InMemoryEmailChallengeRepository } from "./in-memory-email-challenge-repository";
import { InMemoryEmailRequestLog } from "./in-memory-email-request-log";
import { InMemoryEmailSender } from "./in-memory-email-sender";
import { InMemoryRateLimiter } from "./in-memory-rate-limiter";
import { InMemorySessionRepository } from "./in-memory-session-repository";

// The accounts slice's fakes wired together for its tests, sharing one clock.

/** Every fake a request use case needs, with the clock at `now`. */
export function requestDependencies(now: Date) {
	const clock = new FixedClock(now);
	const accounts = new InMemoryAccountRepository();
	const challenges = new InMemoryEmailChallengeRepository();
	accounts.cascadesTo(challenges);
	return {
		accounts,
		challenges,
		sender: new InMemoryEmailSender(),
		clock,
		hasher: new WebCryptoSecretHasher("test-secret"),
		botCheck: new FakeBotCheck(),
		requestLog: new InMemoryEmailRequestLog(),
		requestLimiter: new InMemoryRateLimiter<"email-requests">(
			EMAIL_REQUESTS_PER_IP_PER_MINUTE,
			clock,
		),
		guessLimiter: new InMemoryRateLimiter<"code-guesses">(
			CODE_GUESSES_PER_IP_PER_MINUTE,
			clock,
		),
		logger: new InMemoryLogger(),
	};
}

/**
 * Every fake the request, completion, session and settings use cases need, sharing one clock at
 * `now`, with a publisher that records the events they publish.
 */
export function signInDependencies(now: Date) {
	const dependencies = requestDependencies(now);
	const sessions = new InMemorySessionRepository();
	dependencies.accounts.cascadesTo(sessions);
	return { ...dependencies, sessions, events: new RecordingEventPublisher() };
}
