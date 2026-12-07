import type { Logger } from "@/shared/observability";

import { CompleteChallengeByCode } from "../../application/complete-challenge-by-code";
import { CurrentSession } from "../../application/current-session";
import { RequestSignIn } from "../../application/request-sign-in";
import { RequestSignUp } from "../../application/request-sign-up";
import { SignOut } from "../../application/sign-out";
import type { signInDependencies } from "./helpers";

// For the accounts slice's tests, beside the helpers in `helpers.ts`.

/** Every accounts use case, built by hand from the fakes, as the container will build them. */
export function signInUseCases({
	accounts,
	challenges,
	sender,
	sessions,
	hasher,
	botCheck,
	clock,
	logger,
}: Omit<ReturnType<typeof signInDependencies>, "logger"> & { readonly logger: Logger }) {
	return {
		requestSignUp: new RequestSignUp(
			accounts,
			challenges,
			sender,
			hasher,
			botCheck,
			clock,
			logger,
		),
		requestSignIn: new RequestSignIn(
			accounts,
			challenges,
			sender,
			hasher,
			botCheck,
			clock,
			logger,
		),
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
