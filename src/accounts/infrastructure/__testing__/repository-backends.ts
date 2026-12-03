import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";

import type { AccountRepository } from "../../application/account-repository";
import type { EmailChallengeRepository } from "../../application/email-challenge-repository";
import type { SessionRepository } from "../../application/session-repository";
import { D1AccountRepository } from "../d1-account-repository";
import { D1EmailChallengeRepository } from "../d1-email-challenge-repository";
import { D1SessionRepository } from "../d1-session-repository";
import { InMemoryAccountRepository } from "./in-memory-account-repository";
import { InMemoryEmailChallengeRepository } from "./in-memory-email-challenge-repository";
import { InMemorySessionRepository } from "./in-memory-session-repository";

// What the repository contract tests run against: the fakes and the D1 repositories, so the fakes
// the acceptance tests use can't drift from the database.

/** The slice's three repositories, over one store. */
export interface Repositories {
	readonly accounts: AccountRepository;
	readonly sessions: SessionRepository;
	readonly challenges: EmailChallengeRepository;
}

/** A store opened for one suite. */
export interface OpenBackend {
	/** The three repositories over an empty store. */
	empty(): Promise<Repositories>;
	dispose(): Promise<void>;
}

export interface RepositoryBackend {
	readonly name: string;
	open(): Promise<OpenBackend>;
}

const inMemory: RepositoryBackend = {
	name: "in memory",
	open: async () =>
		await Promise.resolve({
			empty: async () =>
				await Promise.resolve({
					accounts: new InMemoryAccountRepository(),
					sessions: new InMemorySessionRepository(),
					challenges: new InMemoryEmailChallengeRepository(),
				}),
			dispose: async () => {
				await Promise.resolve();
			},
		}),
};

const d1: RepositoryBackend = {
	name: "D1",
	open: async () => {
		const local: LocalD1 = await startLocalD1();
		return {
			empty: async () => {
				// Deleting the accounts deletes their sessions and challenges; a sign-up's has none.
				await local.binding.batch([
					local.binding.prepare("DELETE FROM email_challenges"),
					local.binding.prepare("DELETE FROM accounts"),
				]);
				return d1Repositories(local.binding);
			},
			dispose: local.dispose,
		};
	},
};

/** The D1 repositories over a database. */
export function d1Repositories(database: D1Database): Repositories {
	return {
		accounts: new D1AccountRepository(database),
		sessions: new D1SessionRepository(database),
		challenges: new D1EmailChallengeRepository(database),
	};
}

/** Every store the contract tests run against. */
export const REPOSITORY_BACKENDS: readonly RepositoryBackend[] = [inMemory, d1];
