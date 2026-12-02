import type { AccountRepository } from "./account-repository";
import type { SendChallengeDependencies } from "./send-challenge";

/** What someone sent through the sign-up or sign-in form. */
export interface RequestInput {
	/** The address as it was typed. */
	readonly email: string;
	/** Where the dashboard is served (`https://app.kode.eus`), for the emailed link: never the request's host. */
	readonly appOrigin: string;
}

export interface RequestDependencies extends SendChallengeDependencies {
	readonly accounts: AccountRepository;
}
