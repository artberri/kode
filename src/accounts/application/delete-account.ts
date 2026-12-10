import { type Clock, Command } from "@/shared/building-blocks";
import type { EventPublisher } from "@/shared/events";
import type { Logger } from "@/shared/observability";

import { parseEmailAddress } from "../domain/email-address";
import type { AccountRepository } from "./account-repository";
import type { EmailSender } from "./email-sender";
import type { SecretHasher } from "./secret-hasher";
import type { SessionRepository } from "./session-repository";
import { signedInSession } from "./signed-in-session";

export interface DeleteAccountInput {
	/** The secret the browser's session cookie holds. Never logged. */
	readonly sessionId: string;
	/** The account's address, as it was typed to confirm. Never logged. */
	readonly email: string;
}

/**
 * What deleting the account answers: `deleted`, or `reauthentication-needed` when the session must
 * pass the re-authentication check first, or `wrong-email` when the typed address isn't the
 * account's. Anything but `deleted` deletes nothing.
 */
export type DeleteAccountResult =
	| { readonly status: "deleted" }
	| { readonly status: "reauthentication-needed" }
	| { readonly status: "wrong-email" }
	| { readonly status: "signed-out" };

/**
 * Deletes the signed-in account at once, with everything it owns, once the session signed in within
 * the last 10 minutes, or passed the re-authentication check, and the account's address was typed to
 * confirm. Every session of it ends with it, and its address gets a goodbye email; a goodbye that
 * fails to send is logged and deletes the account all the same. The address can sign up again.
 * Once it is deleted, `account.deleted` tells the other slices to delete what it owned there: no
 * aggregate is left to carry the event, so the use case publishes it itself.
 */
export class DeleteAccount extends Command<DeleteAccountInput, DeleteAccountResult> {
	protected readonly event = "accounts.delete_account";
	readonly #sessions: SessionRepository;
	readonly #accounts: AccountRepository;
	readonly #sender: EmailSender;
	readonly #hasher: SecretHasher;
	readonly #events: EventPublisher;

	constructor(
		sessions: SessionRepository,
		accounts: AccountRepository,
		sender: EmailSender,
		hasher: SecretHasher,
		events: EventPublisher,
		clock: Clock,
		logger: Logger,
	) {
		super(logger, clock);
		this.#sessions = sessions;
		this.#accounts = accounts;
		this.#sender = sender;
		this.#hasher = hasher;
		this.#events = events;
	}

	protected async handle({ sessionId, email }: DeleteAccountInput): Promise<DeleteAccountResult> {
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
		if (parseEmailAddress(email) !== account.email) {
			return { status: "wrong-email" };
		}
		if (!session.signedInRecently(this.clock.now())) {
			return { status: "reauthentication-needed" };
		}
		await this.#accounts.delete(account.id);
		await this.#events.publish([
			{ type: "account.deleted", accountId: account.id, occurredAt: this.clock.now() },
		]);
		const sent = await this.#sender.send({ kind: "goodbye", to: account.email });
		if (sent.status === "failed") {
			this.logger.log({ event: "accounts.send_email", outcome: "failed", code: sent.code });
		}
		return { status: "deleted" };
	}
}
