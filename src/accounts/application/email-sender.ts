import type { EmailAddress } from "../domain/email-address";

/**
 * An email to send, as its kind and the values it needs, never its text: the adapter writes the
 * copy, so the use cases can't put the code in a subject (docs/decisions/0009-cloudflare-email-sending.md).
 */
export type EmailMessage =
	| {
			/**
			 * `sign-in-existing` answers a sign-up for an address that already has an account,
			 * `reauthentication` asks a signed-in person to prove it is them before a sensitive action,
			 * and `email-change` proves a signed-in person owns the address they move their account to.
			 */
			readonly kind:
				| "sign-up"
				| "sign-in"
				| "sign-in-existing"
				| "reauthentication"
				| "email-change";
			readonly to: EmailAddress;
			/** The code that completes the challenge, typed in the browser that asked. */
			readonly code: string;
	  }
	| {
			/** Tells an address an account asked to move to that it already has one, with no code. */
			readonly kind: "email-change-taken";
			readonly to: EmailAddress;
	  }
	| {
			/** Tells a deleted account's address that the account is gone, with no code. */
			readonly kind: "goodbye";
			readonly to: EmailAddress;
	  }
	| {
			/** Answers a sign-in for an address with no account, with no code. */
			readonly kind: "no-account";
			readonly to: EmailAddress;
			/**
			 * The dashboard path of the sign-up page: the adapter puts it on the dashboard's origin it
			 * is configured with, never a request's host.
			 */
			readonly link: string;
	  };

export type EmailSendResult =
	| { readonly status: "sent" }
	/** `code` is the provider's error code, safe to log: it holds no address. */
	| { readonly status: "failed"; readonly code: string };

/** Sends the emails that sign people up and in. */
export abstract class EmailSender {
	abstract send(message: EmailMessage): Promise<EmailSendResult>;
}
