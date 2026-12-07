import type { Logger } from "@/shared/observability";

import { CompleteChallengeByCode } from "../../application/complete-challenge-by-code";
import { CurrentSession } from "../../application/current-session";
import { RequestGate } from "../../application/request-gate";
import { RequestSignIn } from "../../application/request-sign-in";
import { RequestSignUp } from "../../application/request-sign-up";
import { SignOut } from "../../application/sign-out";
import type { requestDependencies, signInDependencies } from "./dependencies";

// For the accounts slice's tests, beside the fakes in `dependencies.ts`.

/** What a request use case's gate needs, with any logger. */
type GateDependencies = Pick<
	ReturnType<typeof requestDependencies>,
	"botCheck" | "requestLimiter"
> & {
	readonly logger: Logger;
};

/** The gate both request use cases share, built from the fakes, as the container builds it. */
export function requestGate({ botCheck, requestLimiter, logger }: GateDependencies): RequestGate {
	return new RequestGate(botCheck, requestLimiter, logger);
}

/** Every accounts use case, built by hand from the fakes, as the container will build them. */
export function signInUseCases(
	dependencies: Omit<ReturnType<typeof signInDependencies>, "logger"> & {
		readonly logger: Logger;
	},
) {
	const { accounts, challenges, sender, sessions, hasher, clock, logger } = dependencies;
	const gate = requestGate(dependencies);
	return {
		requestSignUp: new RequestSignUp(accounts, challenges, sender, hasher, gate, clock, logger),
		requestSignIn: new RequestSignIn(accounts, challenges, sender, hasher, gate, clock, logger),
		completeChallengeByCode: new CompleteChallengeByCode(
			challenges,
			accounts,
			sessions,
			hasher,
			clock,
			logger,
		),
		signOut: new SignOut(sessions, hasher, clock, logger),
		currentSession: new CurrentSession(sessions, accounts, hasher, clock, logger),
	};
}
