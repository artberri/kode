import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import { parseEmailAddress } from "../domain/email-address";
import type { AccountRepository } from "./account-repository";
import type { EmailChallengeRepository } from "./email-challenge-repository";
import type { EmailSender } from "./email-sender";
import type { RequestInput } from "./request";
import type { RequestGate } from "./request-gate";
import type { SecretHasher } from "./secret-hasher";
import { type RequestResult, sendChallenge } from "./send-challenge";

export interface RequestSignUpInput extends RequestInput {
	/** Whether the form's terms checkbox was ticked: no sign-up without it. */
	readonly termsAccepted: boolean;
}

/** What asking to sign up answers: what a sign-in request does, or a refusal for the terms. */
export type RequestSignUpResult = RequestResult | { readonly status: "terms-not-accepted" };

/**
 * Asks to sign up, once the terms are accepted: an address with no account gets a sign-up email, and one that has an account a
 * sign-in email saying so. Both answer "sent", so the form says nothing about who has an account.
 */
export class RequestSignUp extends Command<RequestSignUpInput, RequestSignUpResult> {
	protected readonly event = "accounts.request_sign_up";
	readonly #accounts: AccountRepository;
	readonly #challenges: EmailChallengeRepository;
	readonly #sender: EmailSender;
	readonly #hasher: SecretHasher;
	readonly #gate: RequestGate;

	constructor(
		accounts: AccountRepository,
		challenges: EmailChallengeRepository,
		sender: EmailSender,
		hasher: SecretHasher,
		gate: RequestGate,
		clock: Clock,
		logger: Logger,
	) {
		super(logger, clock);
		this.#accounts = accounts;
		this.#challenges = challenges;
		this.#sender = sender;
		this.#hasher = hasher;
		this.#gate = gate;
	}

	protected async handle(input: RequestSignUpInput): Promise<RequestSignUpResult> {
		const address = parseEmailAddress(input.email);
		if (address === undefined) {
			return { status: "invalid-email" };
		}
		// Before the gate, so a form posted without the box spends no bot check and no limit.
		if (!input.termsAccepted) {
			return { status: "terms-not-accepted" };
		}
		// After the address, so a typo doesn't spend the token; before anything is looked up or sent.
		const refusal = await this.#gate.admit(input, address);
		if (refusal !== undefined) {
			return { status: refusal };
		}
		const account = await this.#accounts.findByEmail(address);
		return await sendChallenge(
			account === undefined
				? { kind: "sign-up", email: address }
				: { kind: "sign-in-existing", email: address, accountId: account.id },
			{
				challenges: this.#challenges,
				sender: this.#sender,
				hasher: this.#hasher,
				clock: this.clock,
				logger: this.logger,
			},
		);
	}
}
