import { type Clock, Command } from "@/shared/building-blocks";
import type { Logger } from "@/shared/observability";

import type { AccountRepository } from "./account-repository";
import type { EmailChallengeRepository } from "./email-challenge-repository";
import type { EmailSender } from "./email-sender";
import type { RequestGate } from "./request-gate";
import type { SecretHasher } from "./secret-hasher";
import { sendChallenge } from "./send-challenge";
import type { SessionRepository } from "./session-repository";
import { signedInSession } from "./signed-in-session";

export interface StartReauthenticationInput {
	/** The secret the browser's session cookie holds. Never logged. */
	readonly sessionId: string;
	/** The IP the request came from, when the platform says (`CF-Connecting-IP`). Never logged. */
	readonly ip?: string;
}

/**
 * What starting the check answers: `passed` when the session signed in recently enough, or the id
 * of the challenge whose code went to the account's address, which the browser keeps to complete it.
 */
export type StartReauthenticationResult =
	| { readonly status: "passed" }
	| { readonly status: "code-sent"; readonly challengeId: string }
	| { readonly status: "signed-out" }
	| { readonly status: "send-failed" }
	| { readonly status: "rate-limited" };

/**
 * The re-authentication check in front of a sensitive action, such as changing the email or deleting
 * the account, so a stolen session can't do it: a session that signed in within the last 10 minutes
 * passes at once; any other gets a 6-digit code sent to the account's current address, under the
 * same limits as the sign-in forms.
 */
export class StartReauthentication extends Command<
	StartReauthenticationInput,
	StartReauthenticationResult
> {
	protected readonly event = "accounts.start_reauthentication";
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
		ip,
	}: StartReauthenticationInput): Promise<StartReauthenticationResult> {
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
		if (session.signedInRecently(this.clock.now())) {
			return { status: "passed" };
		}
		const refusal = await this.#gate.admitSignedIn(ip, account.email);
		if (refusal !== undefined) {
			return { status: refusal };
		}
		const result = await sendChallenge(
			{ kind: "reauthentication", email: account.email, accountId: account.id },
			{
				challenges: this.#challenges,
				sender: this.#sender,
				hasher: this.#hasher,
				clock: this.clock,
				logger: this.logger,
			},
		);
		return result.status === "sent"
			? { status: "code-sent", challengeId: result.challengeId }
			: { status: "send-failed" };
	}
}
