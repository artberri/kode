import type { Clock } from "@/shared/building-blocks";
import { uuidv7 } from "@/shared/db/uuidv7";
import type { Logger } from "@/shared/observability";

import type { EmailAddress } from "../domain/email-address";
import { EmailChallenge } from "../domain/email-challenge";
import type { EmailChallengeRepository } from "./email-challenge-repository";
import type { EmailMessage, EmailSender } from "./email-sender";
import { confirmLink, signUpLink } from "./links";
import { newChallengeSecrets } from "./random";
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
	| { readonly status: "invalid-email" };

export type ChallengeEmail =
	| { readonly kind: "sign-up"; readonly email: EmailAddress }
	| { readonly kind: "no-account"; readonly email: EmailAddress }
	| {
			readonly kind: "sign-in" | "sign-in-existing";
			readonly email: EmailAddress;
			readonly accountId: string;
	  };

/**
 * Deletes the address's earlier challenges, makes a new one and emails its link and code. An address
 * with no account to sign in to gets no challenge, only an email saying so, but the answer carries
 * a challenge id all the same, so it reads like any other. A request that loses a race for the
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
	if (request.kind === "no-account") {
		message = { kind: "no-account", to: request.email, link: signUpLink() };
	} else {
		const { token, code } = newChallengeSecrets();
		const challenge = EmailChallenge.create({
			id,
			...(request.kind === "sign-up"
				? { purpose: "sign-up", accountId: null }
				: { purpose: "sign-in", accountId: request.accountId }),
			email: request.email,
			tokenHash: await hasher.hashToken(token),
			codeHmac: await hasher.hmacCode(code),
			now,
		});
		// Another request for the address saved its challenge in between: that one's email is the
		// one that works, so this one sends nothing and asks the person to try again.
		if ((await challenges.save(challenge)).status === "conflict") {
			logger.log({ event: "accounts.send_challenge", outcome: "failed", reason: "conflict" });
			return { status: "send-failed" };
		}
		message = {
			kind: request.kind,
			to: request.email,
			link: confirmLink(token),
			code,
		};
	}
	const sent = await sender.send(message);
	if (sent.status === "failed") {
		logger.log({ event: "accounts.send_email", outcome: "failed", code: sent.code });
		return { status: "send-failed" };
	}
	return { status: "sent", challengeId: id };
}
