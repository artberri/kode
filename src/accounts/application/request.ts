import type { AccountRepository } from "./account-repository";
import type { SendChallengeDependencies } from "./send-challenge";

/** What someone sent through the sign-up or sign-in form. */
export interface RequestInput {
	/** The address as it was typed. */
	readonly email: string;
}

export interface RequestDependencies extends SendChallengeDependencies {
	readonly accounts: AccountRepository;
}
