// oxlint-disable import/max-dependencies -- it builds every use case of the slice, so it grows with every use case
import type { Logger } from "@/shared/observability";

import { CompleteChallengeByCode } from "../../application/complete-challenge-by-code";
import { CompleteEmailChange } from "../../application/complete-email-change";
import { CompleteReauthentication } from "../../application/complete-reauthentication";
import { CurrentSession } from "../../application/current-session";
import { DeleteAccount } from "../../application/delete-account";
import { RequestEmailChange } from "../../application/request-email-change";
import { RequestGate } from "../../application/request-gate";
import { RequestSignIn } from "../../application/request-sign-in";
import { RequestSignUp } from "../../application/request-sign-up";
import { SignOut } from "../../application/sign-out";
import { StartReauthentication } from "../../application/start-reauthentication";
import type { signInDependencies } from "./dependencies";

// For the accounts slice's tests, beside the fakes in `dependencies.ts`.

type GatePorts = ConstructorParameters<typeof RequestGate>;

/** What a request use case's gate needs, fakes or real adapters alike. */
interface GateDependencies {
	readonly botCheck: GatePorts[0];
	readonly requestLimiter: GatePorts[1];
	readonly requestLog: GatePorts[2];
	readonly hasher: GatePorts[3];
	readonly clock: GatePorts[4];
	readonly logger: GatePorts[5];
}

/** The gate both request use cases share, built from the fakes, as the container builds it. */
export function requestGate({
	botCheck,
	requestLimiter,
	requestLog,
	hasher,
	clock,
	logger,
}: GateDependencies): RequestGate {
	return new RequestGate(botCheck, requestLimiter, requestLog, hasher, clock, logger);
}

/** Every accounts use case, built by hand from the fakes, as the container will build them. */
export function signInUseCases(
	dependencies: Omit<ReturnType<typeof signInDependencies>, "logger"> & {
		readonly logger: Logger;
	},
) {
	const { accounts, challenges, sender, sessions, hasher, guessLimiter, clock, logger } =
		dependencies;
	const gate = requestGate(dependencies);
	return {
		requestSignUp: new RequestSignUp(accounts, challenges, sender, hasher, gate, clock, logger),
		requestSignIn: new RequestSignIn(accounts, challenges, sender, hasher, gate, clock, logger),
		completeChallengeByCode: new CompleteChallengeByCode(
			challenges,
			accounts,
			sessions,
			hasher,
			guessLimiter,
			clock,
			logger,
		),
		signOut: new SignOut(sessions, hasher, clock, logger),
		currentSession: new CurrentSession(sessions, accounts, hasher, clock, logger),
		...settingsUseCases(dependencies, gate),
	};
}

/** The use cases behind the settings page's sensitive actions, built from the same fakes. */
function settingsUseCases(
	{
		accounts,
		challenges,
		sender,
		sessions,
		hasher,
		guessLimiter,
		events,
		clock,
		logger,
	}: Parameters<typeof signInUseCases>[0],
	gate: RequestGate,
) {
	// Starting a step and completing it take the same ports, in the same order.
	const toStart = [sessions, accounts, challenges, sender, hasher, gate, clock, logger] as const;
	const toComplete = [
		challenges,
		accounts,
		sessions,
		hasher,
		guessLimiter,
		clock,
		logger,
	] as const;
	return {
		startReauthentication: new StartReauthentication(...toStart),
		completeReauthentication: new CompleteReauthentication(...toComplete),
		requestEmailChange: new RequestEmailChange(...toStart),
		completeEmailChange: new CompleteEmailChange(...toComplete),
		deleteAccount: new DeleteAccount(sessions, accounts, sender, hasher, events, clock, logger),
	};
}
