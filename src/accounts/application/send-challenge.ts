import type { Clock } from "@/shared/building-blocks";
import { uuidv7 } from "@/shared/db/uuidv7";
import type { Logger } from "@/shared/observability";

import type { EmailAddress } from "../domain/email-address";
import { EmailChallenge } from "../domain/email-challenge";
import type { EmailChallengeRepository } from "./email-challenge-repository";
import type { EmailMessage, EmailSender } from "./email-sender";
import { signUpLink } from "./links";
import { newChallengeCode } from "./random";
import type { SecretHasher } from "./secret-hasher";

export interface SendChallengeDependencies {
	readonly challenges: EmailChallengeRepository;
	readonly sender: EmailSender;
	readonly clock: Clock;
	readonly hasher: SecretHasher;
	readonly logger: Logger;
}

/** What a request to sign up or sign in answers: the same for every account state. */
export type RequestResult =
	| { readonly status: "sent"; readonly challengeId: string }
	| { readonly status: "send-failed" }
	| { readonly status: "invalid-email" }
	| { readonly status: "bot-check-failed" }
	| { readonly status: "rate-limited" };

export type ChallengeEmail =
	| { readonly kind: "sign-up"; readonly email: EmailAddress }
	| { readonly kind: "no-account"; readonly email: EmailAddress }
	| { readonly kind: "email-change-taken"; readonly email: EmailAddress }
	| {
			readonly kind: "sign-in" | "sign-in-existing" | "reauthentication" | "email-change";
			readonly email: EmailAddress;
			readonly accountId: string;
	  };

/** The challenge's purpose for each kind of email that carries a code. */
function purposeOf(
	request: Exclude<ChallengeEmail, { readonly kind: "no-account" | "email-change-taken" }>,
) {
	if (request.kind === "sign-up") {
		return { purpose: "sign-up", accountId: null } as const;
	}
	const purpose =
		request.kind === "reauthentication" || request.kind === "email-change"
			? request.kind
			: "sign-in";
	return { purpose, accountId: request.accountId } as const;
}

/**
 * Deletes the address's earlier challenges, makes a new one and emails its code. An address
 * with no account to sign in to, or one an account asked to move to that has an account already,
 * gets no challenge, only an email saying so, but the answer carries a challenge id all the same,
 * so it reads like any other. A request that loses a race for the
 * address to another sends nothing and answers `send-failed`.
 */
export async function sendChallenge(
	request: ChallengeEmail,
	{ challenges, sender, clock, hasher, logger }: SendChallengeDependencies,
): Promise<RequestResult> {
	const now = clock.now();
	const id = uuidv7(now.getTime());
	// A new request voids every earlier challenge for the address, whatever it asks for (B6).
	await challenges.deleteByEmail(request.email);
	let message: EmailMessage;
	if (request.kind === "no-account" || request.kind === "email-change-taken") {
		message =
			request.kind === "no-account"
				? { kind: "no-account", to: request.email, link: signUpLink() }
				: { kind: "email-change-taken", to: request.email };
	} else {
		const code = newChallengeCode();
		const challenge = EmailChallenge.create({
			id,
			...purposeOf(request),
			email: request.email,
			codeHmac: await hasher.hmacCode(code),
			now,
		});
		// Another request for the address saved its challenge in between: that one's email is the
		// one that works, so this one sends nothing and asks the person to try again.
		if ((await challenges.save(challenge)).status === "conflict") {
			logger.log({ event: "accounts.send_challenge", outcome: "failed", reason: "conflict" });
			return { status: "send-failed" };
		}
		message = { kind: request.kind, to: request.email, code };
	}
	const sent = await sender.send(message);
	if (sent.status === "failed") {
		logger.log({ event: "accounts.send_email", outcome: "failed", code: sent.code });
		return { status: "send-failed" };
	}
	return { status: "sent", challengeId: id };
}
