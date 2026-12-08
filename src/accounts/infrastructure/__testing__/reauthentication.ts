import { uuidv7 } from "@/shared/db/uuidv7";

import { Session } from "../../domain/session";
import { signInDependencies } from "./dependencies";
import { challengeIdOf, codeOf, emailAddress, onlyMessage } from "./helpers";
import { signInUseCases } from "./use-cases";

// For the re-authentication tests: an account signed in 11 minutes ago, past the recent sign-in.

export const SIGNED_IN_AT = new Date("2026-12-01T10:00:00Z");
export const ADDRESS = emailAddress("ane@kode.eus");
export const OTHER_ADDRESS = emailAddress("jon@kode.eus");
/** The address an email change moves `ADDRESS`'s account to. */
export const NEW_ADDRESS = emailAddress("ane.berria@kode.eus");
export const SESSION_SECRET = "ane-session-secret";
export const IP = "203.0.113.7";
export const MINUTE_MS = 60 * 1000;

/** Runs `attempt` `times` times, one after the other, as a person would. */
export async function repeat<T>(times: number, attempt: () => Promise<T>): Promise<T[]> {
	return await Array.from({ length: times }).reduce<Promise<T[]>>(
		async (done) => [...(await done), await attempt()],
		Promise.resolve([]),
	);
}

type Check = (sessionId?: string) => Promise<{ challengeId: string; code: string }>;
type CompleteCheck = (challengeId: string, code: string, sessionId?: string) => Promise<unknown>;

/** The email change's steps, as the settings page takes them, over the re-authentication's. */
function emailChangeSteps(
	useCases: ReturnType<typeof signInUseCases>,
	sender: ReturnType<typeof signInDependencies>["sender"],
	ask: Check,
	complete: CompleteCheck,
) {
	const requestChange = async (email: string, sessionId = SESSION_SECRET, ip = IP) =>
		await useCases.requestEmailChange.execute({ sessionId, email, ip });
	/** Passes the check, asks to move to `email`, and gives back the code the new address got. */
	const askChange = async (email: string = NEW_ADDRESS, sessionId = SESSION_SECRET) => {
		const check = await ask(sessionId);
		await complete(check.challengeId, check.code, sessionId);
		sender.sent.length = 0;
		const result = await requestChange(email, sessionId);
		const code = codeOf(onlyMessage(sender));
		return {
			challengeId: challengeIdOf(result),
			code,
			wrongCode: code === "000000" ? "000001" : "000000",
		};
	};
	const completeChange = async (
		challengeId: string | undefined,
		code: string,
		sessionId = SESSION_SECRET,
		ip = IP,
	) => await useCases.completeEmailChange.execute({ sessionId, challengeId, code, ip });
	return { requestChange, askChange, completeChange };
}

/**
 * Deleting the account, as the settings page does, typing `email` to confirm. Spread after the use
 * cases, which hold the use case under the same name.
 */
function deletionSteps(useCases: ReturnType<typeof signInUseCases>) {
	const deleteAccount = async (email: string, sessionId = SESSION_SECRET) =>
		await useCases.deleteAccount.execute({ sessionId, email });
	return { deleteAccount };
}

/**
 * The fakes and use cases, with `ADDRESS`'s account signed in at `SIGNED_IN_AT` under
 * `SESSION_SECRET` and the clock 11 minutes later; `ask` starts the check and reads the code sent.
 */
export async function reauthenticationSetup() {
	const dependencies = signInDependencies(SIGNED_IN_AT);
	const useCases = signInUseCases(dependencies);
	const { accounts, sessions, hasher, sender, clock } = dependencies;
	/** An account whose browser signed in at `SIGNED_IN_AT`, holding `secret` in its cookie. */
	const signedIn = async (email: typeof ADDRESS, secret: string) => {
		const account = await accounts.seed(email, SIGNED_IN_AT);
		const session = Session.create({
			id: uuidv7(SIGNED_IN_AT.getTime()),
			idHash: await hasher.hashToken(secret),
			accountId: account.id,
			now: SIGNED_IN_AT,
		});
		await sessions.save(session);
		return { account, session };
	};
	const { account, session } = await signedIn(ADDRESS, SESSION_SECRET);
	const start = async (sessionId = SESSION_SECRET, ip = IP) =>
		await useCases.startReauthentication.execute({ sessionId, ip });
	/** Starts the check past the recent sign-in, and gives back the code the email carried. */
	const ask = async (sessionId = SESSION_SECRET, ip = IP) => {
		sender.sent.length = 0;
		const result = await start(sessionId, ip);
		const code = codeOf(onlyMessage(sender));
		return {
			challengeId: challengeIdOf(result),
			code,
			wrongCode: code === "000000" ? "000001" : "000000",
		};
	};
	const complete = async (
		challengeId: string | undefined,
		code: string,
		sessionId = SESSION_SECRET,
		ip = IP,
	) => await useCases.completeReauthentication.execute({ sessionId, challengeId, code, ip });
	clock.advance(11 * MINUTE_MS);
	return {
		...dependencies,
		...useCases,
		account,
		session,
		signedIn,
		start,
		ask,
		complete,
		...emailChangeSteps(useCases, sender, ask, complete),
		...deletionSteps(useCases),
	};
}
