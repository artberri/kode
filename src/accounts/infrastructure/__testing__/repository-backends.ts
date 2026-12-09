// oxlint-disable import/max-dependencies -- one fake and one D1 adapter per store, so it grows with every store
import type { Clock } from "@/shared/building-blocks";
import { SystemClock } from "@/shared/building-blocks/infrastructure/system-clock";
import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";

import type { AccountRepository } from "../../application/account-repository";
import type { EmailChallengeRepository } from "../../application/email-challenge-repository";
import type { EmailRequestLog } from "../../application/email-request-log";
import type { SessionRepository } from "../../application/session-repository";
import { D1AccountRepository } from "../d1-account-repository";
import { D1EmailChallengeRepository } from "../d1-email-challenge-repository";
import { D1EmailRequestLog } from "../d1-email-request-log";
import { D1SessionRepository } from "../d1-session-repository";
import { InMemoryAccountRepository } from "./in-memory-account-repository";
import { InMemoryEmailChallengeRepository } from "./in-memory-email-challenge-repository";
import { InMemoryEmailRequestLog } from "./in-memory-email-request-log";
import { InMemorySessionRepository } from "./in-memory-session-repository";

// What the repository contract tests run against: the fakes and the D1 repositories, so the fakes
// the acceptance tests use can't drift from the database.

/** The slice's three repositories and its log of email requests, over one store. */
export interface Repositories {
	readonly accounts: AccountRepository;
	readonly sessions: SessionRepository;
	readonly challenges: EmailChallengeRepository;
	readonly requestLog: EmailRequestLog;
}

/** A store opened for one suite. */
export interface OpenBackend {
	/** The repositories over an empty store. */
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
			empty: async () => {
				const accounts = new InMemoryAccountRepository();
				const sessions = new InMemorySessionRepository();
				const challenges = new InMemoryEmailChallengeRepository();
				accounts.cascadesTo(sessions, challenges);
				return await Promise.resolve({
					accounts,
					sessions,
					challenges,
					requestLog: new InMemoryEmailRequestLog(),
				});
			},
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
					local.binding.prepare("DELETE FROM email_requests"),
				]);
				return d1Repositories(local.binding, new SystemClock());
			},
			dispose: local.dispose,
		};
	},
};

/** The D1 repositories over a database, stamping their rows with `clock`'s time. */
export function d1Repositories(database: D1Database, clock: Clock): Repositories {
	return {
		accounts: new D1AccountRepository(database, clock),
		sessions: new D1SessionRepository(database, clock),
		challenges: new D1EmailChallengeRepository(database, clock),
		requestLog: new D1EmailRequestLog(database, clock),
	};
}

/** Every store the contract tests run against. */
export const REPOSITORY_BACKENDS: readonly RepositoryBackend[] = [inMemory, d1];
