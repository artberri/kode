import { runCommand } from "@/shared/observability";

import { parseEmailAddress } from "../domain/email-address";
import type { RequestDependencies, RequestInput } from "./request";
import { type RequestResult, sendChallenge } from "./send-challenge";

/**
 * Asks to sign up: an address with no account gets a sign-up email, and one that has an account a
 * sign-in email saying so. Both answer "sent", so the form says nothing about who has an account.
 */
export async function requestSignUp(
	{ email, appOrigin }: RequestInput,
	dependencies: RequestDependencies,
): Promise<RequestResult> {
	return await runCommand(
		"accounts.request_sign_up",
		async (): Promise<RequestResult> => {
			const address = parseEmailAddress(email);
			if (address === undefined) {
				return { status: "invalid-email" };
			}
			const account = await dependencies.accounts.findByEmail(address);
			return await sendChallenge(
				account === undefined
					? { kind: "sign-up", email: address, appOrigin }
					: {
							kind: "sign-in-existing",
							email: address,
							appOrigin,
							accountId: account.id,
						},
				dependencies,
			);
		},
		{
			log: (entry) => {
				dependencies.logger.log(entry);
			},
			now: () => dependencies.clock.now().getTime(),
		},
	);
}
