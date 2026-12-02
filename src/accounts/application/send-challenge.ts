import { uuidv7 } from "@/shared/db/uuidv7";
import type { Logger } from "@/shared/observability";

import type { EmailAddress } from "../domain/email-address";
import { CHALLENGE_LIFETIME_MS, type EmailChallenge } from "../domain/email-challenge";
import type { Clock } from "./clock";
import type { EmailChallengeStore } from "./email-challenge-store";
import type { EmailMessage, EmailSender } from "./email-sender";
import { confirmLink, signUpLink } from "./links";
import { newChallengeSecrets } from "./random";
import type { SecretHasher } from "./secret-hasher";

export interface SendChallengeDependencies {
	readonly challenges: EmailChallengeStore;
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
	| { readonly kind: "sign-up"; readonly email: EmailAddress; readonly appOrigin: string }
	| { readonly kind: "no-account"; readonly email: EmailAddress; readonly appOrigin: string }
	| {
			readonly kind: "sign-in" | "sign-in-existing";
			readonly email: EmailAddress;
			readonly appOrigin: string;
			readonly accountId: string;
	  };

/**
 * Voids the address's earlier challenges, makes a new one and emails its link and code. An address
 * with no account to sign in to gets no challenge, only an email saying so, but the answer carries
 * a challenge id all the same, so it reads like any other.
 */
export async function sendChallenge(
	request: ChallengeEmail,
	{ challenges, sender, clock, hasher, logger }: SendChallengeDependencies,
): Promise<RequestResult> {
	const now = clock.now();
	const id = uuidv7(now.getTime());
	let message: EmailMessage;
	if (request.kind === "no-account") {
		await challenges.voidAllFor(request.email);
		message = { kind: "no-account", to: request.email, link: signUpLink(request.appOrigin) };
	} else {
		const { token, code } = newChallengeSecrets();
		const challenge: EmailChallenge = {
			id,
			...(request.kind === "sign-up"
				? { purpose: "sign-up", accountId: null }
				: { purpose: "sign-in", accountId: request.accountId }),
			email: request.email,
			tokenHash: await hasher.hashToken(token),
			codeHmac: await hasher.hmacCode(code),
			failedGuesses: 0,
			expiresAt: new Date(now.getTime() + CHALLENGE_LIFETIME_MS),
			usedAt: null,
		};
		await challenges.add(challenge);
		message = {
			kind: request.kind,
			to: request.email,
			link: confirmLink(request.appOrigin, token),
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
