// oxlint-disable import/max-dependencies -- the ports of a signed-in check and of sending a code, one file each, and the address parser
import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import { parseEmailAddress } from "../domain/email-address";
import type { AccountRepository } from "./account-repository";
import type { EmailChallengeRepository } from "./email-challenge-repository";
import type { EmailSender } from "./email-sender";
import type { RequestGate } from "./request-gate";
import type { SecretHasher } from "./secret-hasher";
import { sendChallenge } from "./send-challenge";
import type { SessionRepository } from "./session-repository";
import { signedInSession } from "./signed-in-session";

export interface RequestEmailChangeInput {
	/** The secret the browser's session cookie holds. Never logged. */
	readonly sessionId: string;
	/** The new address, as it was typed. Never logged. */
	readonly email: string;
	/** The IP the request came from, when the platform says (`CF-Connecting-IP`). Never logged. */
	readonly ip?: string;
}

/**
 * What asking to change the email answers: the id of the challenge whose code went to the new
 * address, which the browser keeps to complete it, or `reauthentication-needed` when the session
 * must pass the re-authentication check first. A new address that has an account answers `sent`
 * too, so the form says nothing about who has one.
 */
export type RequestEmailChangeResult =
	| { readonly status: "sent"; readonly challengeId: string }
	| { readonly status: "reauthentication-needed" }
	| { readonly status: "signed-out" }
	| { readonly status: "invalid-email" }
	| { readonly status: "same-email" }
	| { readonly status: "send-failed" }
	| { readonly status: "rate-limited" };

/**
 * Asks to move the account to another address: once the session signed in within the last 10
 * minutes, or passed the re-authentication check, a 6-digit code goes to the new address, under the
 * same limits as the sign-in forms. A new address that already has an account gets an email saying
 * so instead, and nothing changes.
 */
export class RequestEmailChange extends Command<RequestEmailChangeInput, RequestEmailChangeResult> {
	protected readonly event = "accounts.request_email_change";
	readonly #sessions: SessionRepository;
	readonly #accounts: AccountRepository;
	readonly #challenges: EmailChallengeRepository;
	readonly #sender: EmailSender;
	readonly #hasher: SecretHasher;
	readonly #gate: RequestGate;

	constructor(
		sessions: SessionRepository,
		accounts: AccountRepository,
		challenges: EmailChallengeRepository,
		sender: EmailSender,
		hasher: SecretHasher,
		gate: RequestGate,
		clock: Clock,
		logger: Logger,
	) {
		super(logger, clock);
		this.#sessions = sessions;
		this.#accounts = accounts;
		this.#challenges = challenges;
		this.#sender = sender;
		this.#hasher = hasher;
		this.#gate = gate;
	}

	protected async handle({
		sessionId,
		email,
		ip,
	}: RequestEmailChangeInput): Promise<RequestEmailChangeResult> {
		const signedIn = await signedInSession(sessionId, {
			sessions: this.#sessions,
			accounts: this.#accounts,
			hasher: this.#hasher,
			clock: this.clock,
		});
		if (signedIn === undefined) {
			return { status: "signed-out" };
		}
		const { session, account } = signedIn;
		const address = parseEmailAddress(email);
		if (address === undefined) {
			return { status: "invalid-email" };
		}
		if (address === account.email) {
			return { status: "same-email" };
		}
		if (!session.signedInRecently(this.clock.now())) {
			return { status: "reauthentication-needed" };
		}
		const refusal = await this.#gate.admitSignedIn(ip, address);
		if (refusal !== undefined) {
			return { status: refusal };
		}
		const holder = await this.#accounts.findByEmail(address);
		const result = await sendChallenge(
			holder === undefined
				? { kind: "email-change", email: address, accountId: account.id }
				: { kind: "email-change-taken", email: address },
			{
				challenges: this.#challenges,
				sender: this.#sender,
				hasher: this.#hasher,
				clock: this.clock,
				logger: this.logger,
			},
		);
		return result.status === "sent"
			? { status: "sent", challengeId: result.challengeId }
			: { status: "send-failed" };
	}
}
