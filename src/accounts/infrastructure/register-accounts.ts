import type { ContainerBuilder } from "diod";

import { AccountRepository } from "../application/account-repository";
import { EmailChallengeRepository } from "../application/email-challenge-repository";
import { SessionRepository } from "../application/session-repository";
import { D1AccountRepository } from "./d1-account-repository";
import { D1EmailChallengeRepository } from "./d1-email-challenge-repository";
import { D1SessionRepository } from "./d1-session-repository";

/** The bindings the accounts slice's adapters need. */
export type AccountsBindings = Pick<CloudflareEnv, "DB">;

/**
 * Adds the accounts slice's adapters to a container built for one request or job run, from that
 * run's bindings (docs/decisions/0022-command-query-classes-and-diod.md). The use cases join them
 * once the email sender and the code secret are wired.
 */
export function registerAccounts(builder: ContainerBuilder, env: AccountsBindings): void {
	builder.register(AccountRepository).useFactory(() => new D1AccountRepository(env.DB));
	builder.register(SessionRepository).useFactory(() => new D1SessionRepository(env.DB));
	builder
		.register(EmailChallengeRepository)
		.useFactory(() => new D1EmailChallengeRepository(env.DB));
}
