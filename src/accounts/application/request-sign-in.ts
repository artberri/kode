import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import { parseEmailAddress } from "../domain/email-address";
import type { AccountRepository } from "./account-repository";
import type { BotCheck } from "./bot-check";
import type { EmailChallengeRepository } from "./email-challenge-repository";
import type { EmailSender } from "./email-sender";
import { passesBotCheck, type RequestInput } from "./request";
import type { SecretHasher } from "./secret-hasher";
import { type RequestResult, sendChallenge } from "./send-challenge";

/**
 * Asks to sign in: an address with an account gets a sign-in email, and one with none an email
 * saying so, with a link to sign up. Both answer "sent", so the form says nothing about who has an
 * account.
 */
export class RequestSignIn extends Command<RequestInput, RequestResult> {
	protected readonly event = "accounts.request_sign_in";
	readonly #accounts: AccountRepository;
	readonly #challenges: EmailChallengeRepository;
	readonly #sender: EmailSender;
	readonly #hasher: SecretHasher;
	readonly #botCheck: BotCheck;

	constructor(
		accounts: AccountRepository,
		challenges: EmailChallengeRepository,
		sender: EmailSender,
		hasher: SecretHasher,
		botCheck: BotCheck,
		clock: Clock,
		logger: Logger,
	) {
		super(logger, clock);
		this.#accounts = accounts;
		this.#challenges = challenges;
		this.#sender = sender;
		this.#hasher = hasher;
		this.#botCheck = botCheck;
	}

	protected async handle(input: RequestInput): Promise<RequestResult> {
		const address = parseEmailAddress(input.email);
		if (address === undefined) {
			return { status: "invalid-email" };
		}
		// After the address, so a typo doesn't spend the token; before anything is looked up or sent.
		if (!(await passesBotCheck(input, this.#botCheck, this.logger))) {
			return { status: "bot-check-failed" };
		}
		const account = await this.#accounts.findByEmail(address);
		return await sendChallenge(
			account === undefined
				? { kind: "no-account", email: address }
				: { kind: "sign-in", email: address, accountId: account.id },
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
