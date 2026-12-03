import { CompleteChallengeByCode } from "../../application/complete-challenge-by-code";
import { CompleteChallengeByLink } from "../../application/complete-challenge-by-link";
import { CurrentSession } from "../../application/current-session";
import { RequestSignIn } from "../../application/request-sign-in";
import { RequestSignUp } from "../../application/request-sign-up";
import { SignOut } from "../../application/sign-out";
import type { signInDependencies } from "./helpers";

// For the accounts slice's tests, beside the helpers in `testing.ts`.

/** Every accounts use case, built by hand from the fakes, as the container will build them. */
export function signInUseCases({
	accounts,
	challenges,
	sender,
	sessions,
	hasher,
	clock,
	logger,
}: ReturnType<typeof signInDependencies>) {
	return {
		requestSignUp: new RequestSignUp(accounts, challenges, sender, hasher, clock, logger),
		requestSignIn: new RequestSignIn(accounts, challenges, sender, hasher, clock, logger),
		completeChallengeByLink: new CompleteChallengeByLink(
			challenges,
			accounts,
			sessions,
			hasher,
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
