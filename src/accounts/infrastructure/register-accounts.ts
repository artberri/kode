import type { ContainerBuilder } from "diod";

import { Clock } from "@/shared/building-blocks";
import { EventPublisher } from "@/shared/events";
import { Logger } from "@/shared/observability";

import { AccountRepository } from "../application/account-repository";
import { BotCheck } from "../application/bot-check";
import { CodeGuessLimiter } from "../application/code-guess-limiter";
import { CompleteChallengeByCode } from "../application/complete-challenge-by-code";
import { CompleteEmailChange } from "../application/complete-email-change";
import { CompleteReauthentication } from "../application/complete-reauthentication";
import { CurrentSession } from "../application/current-session";
import { DeleteAccount } from "../application/delete-account";
import { DeleteExpiredChallenges } from "../application/delete-expired-challenges";
import { DeleteExpiredSessions } from "../application/delete-expired-sessions";
import { DeleteOldEmailRequests } from "../application/delete-old-email-requests";
import { EmailChallengeRepository } from "../application/email-challenge-repository";
import { EmailRequestLimiter } from "../application/email-request-limiter";
import { EmailRequestLog } from "../application/email-request-log";
import { EmailSender } from "../application/email-sender";
import { ExportAccountData } from "../application/export-account-data";
import { ListExistingAccounts } from "../application/list-existing-accounts";
import { RequestEmailChange } from "../application/request-email-change";
import { RequestGate } from "../application/request-gate";
import { RequestSignIn } from "../application/request-sign-in";
import { RequestSignUp } from "../application/request-sign-up";
import { SecretHasher } from "../application/secret-hasher";
import { SessionRepository } from "../application/session-repository";
import { SignOut } from "../application/sign-out";
import { StartReauthentication } from "../application/start-reauthentication";
import { CloudflareEmailSender } from "./cloudflare-email-sender";
import { CloudflareRateLimiter } from "./cloudflare-rate-limiter";
import { D1AccountRepository } from "./d1-account-repository";
import { D1EmailChallengeRepository } from "./d1-email-challenge-repository";
import { D1EmailRequestLog } from "./d1-email-request-log";
import { D1SessionRepository } from "./d1-session-repository";
import { TurnstileBotCheck } from "./turnstile-bot-check";
import { WebCryptoSecretHasher } from "./web-crypto-secret-hasher";

/** The bindings, vars and secrets the accounts slice's adapters need. */
export type AccountsBindings = Pick<
	CloudflareEnv,
	| "DB"
	| "EMAIL"
	| "APP_ORIGIN"
	| "CHALLENGE_SECRET"
	| "TURNSTILE_SECRET"
	| "EMAIL_REQUEST_LIMITER"
	| "CODE_GUESS_LIMITER"
>;

/** The bindings the jobs Worker gives the accounts slice: the database only. */
export type AccountsJobsBindings = Pick<AccountsBindings, "DB">;

/**
 * Adds the accounts slice's sign-in use cases and adapters to a container built for one request,
 * from that request's bindings (docs/decisions/0022-command-query-classes-and-diod.md). The
 * composition root registers what every slice shares, `Clock`, `Logger` and `EventPublisher`.
 */
export function registerAccounts(builder: ContainerBuilder, env: AccountsBindings): void {
	registerRepositories(builder, env);
	registerServices(builder, env);
	registerSignInUseCases(builder);
	registerSettingsUseCases(builder);
}

/**
 * Adds the accounts slice's scheduled jobs and the repositories they use to a container built for
 * one run of the jobs Worker, which has no email binding or secret (docs/decisions/0024-jobs-worker.md).
 */
export function registerAccountsJobs(builder: ContainerBuilder, env: AccountsJobsBindings): void {
	registerRepositories(builder, env);
	registerCleanUpUseCases(builder);
}

/** The D1 repositories and the request log, over the database binding. */
function registerRepositories(builder: ContainerBuilder, env: AccountsJobsBindings): void {
	builder
		.register(AccountRepository)
		.useFactory((container) => new D1AccountRepository(env.DB, container.get(Clock)));
	builder
		.register(SessionRepository)
		.useFactory((container) => new D1SessionRepository(env.DB, container.get(Clock)));
	builder
		.register(EmailChallengeRepository)
		.useFactory((container) => new D1EmailChallengeRepository(env.DB, container.get(Clock)));
	builder
		.register(EmailRequestLog)
		.useFactory((container) => new D1EmailRequestLog(env.DB, container.get(Clock)));
}

/** The adapters over the email binding and the secrets. */
function registerServices(builder: ContainerBuilder, env: AccountsBindings): void {
	builder
		.register(EmailSender)
		.useFactory(() => new CloudflareEmailSender(env.EMAIL, env.APP_ORIGIN));
	builder
		.register(SecretHasher)
		.useFactory(() => new WebCryptoSecretHasher(env.CHALLENGE_SECRET));
	builder.register(BotCheck).useFactory(() => new TurnstileBotCheck(env.TURNSTILE_SECRET));
	builder
		.register(EmailRequestLimiter)
		.useFactory(() => new CloudflareRateLimiter<"email-requests">(env.EMAIL_REQUEST_LIMITER));
	builder
		.register(CodeGuessLimiter)
		.useFactory(() => new CloudflareRateLimiter<"code-guesses">(env.CODE_GUESS_LIMITER));
}

/** The sign-in use cases, with their ports in constructor order, which diod checks when it compiles. */
function registerSignInUseCases(builder: ContainerBuilder): void {
	registerRequestGate(builder);
	builder
		.registerAndUse(RequestSignUp)
		.withDependencies([
			AccountRepository,
			EmailChallengeRepository,
			EmailSender,
			SecretHasher,
			RequestGate,
			Clock,
			Logger,
		]);
	builder
		.registerAndUse(RequestSignIn)
		.withDependencies([
			AccountRepository,
			EmailChallengeRepository,
			EmailSender,
			SecretHasher,
			RequestGate,
			Clock,
			Logger,
		]);
	builder
		.registerAndUse(CompleteChallengeByCode)
		.withDependencies([
			EmailChallengeRepository,
			AccountRepository,
			SessionRepository,
			SecretHasher,
			CodeGuessLimiter,
			Clock,
			Logger,
		]);
	builder
		.registerAndUse(SignOut)
		.withDependencies([SessionRepository, SecretHasher, Clock, Logger]);
	builder
		.registerAndUse(CurrentSession)
		.withDependencies([SessionRepository, AccountRepository, SecretHasher, Clock, Logger]);
}

/**
 * What the settings page uses: the data export, the check in front of its sensitive actions, and
 * those actions.
 */
function registerSettingsUseCases(builder: ContainerBuilder): void {
	builder
		.registerAndUse(ExportAccountData)
		.withDependencies([AccountRepository, SessionRepository, Clock]);
	registerSensitiveStep(builder, StartReauthentication, CompleteReauthentication);
	registerSensitiveStep(builder, RequestEmailChange, CompleteEmailChange);
	builder
		.registerAndUse(DeleteAccount)
		.withDependencies([
			SessionRepository,
			AccountRepository,
			EmailSender,
			SecretHasher,
			EventPublisher,
			Clock,
			Logger,
		]);
}

/**
 * A sensitive step's two commands: one sends a code, the other takes it. Each pair takes the same
 * ports, in the same order.
 */
function registerSensitiveStep(
	builder: ContainerBuilder,
	start: typeof StartReauthentication | typeof RequestEmailChange,
	complete: typeof CompleteReauthentication | typeof CompleteEmailChange,
): void {
	builder
		.registerAndUse(start)
		.withDependencies([
			SessionRepository,
			AccountRepository,
			EmailChallengeRepository,
			EmailSender,
			SecretHasher,
			RequestGate,
			Clock,
			Logger,
		]);
	builder
		.registerAndUse(complete)
		.withDependencies([
			EmailChallengeRepository,
			AccountRepository,
			SessionRepository,
			SecretHasher,
			CodeGuessLimiter,
			Clock,
			Logger,
		]);
}

/** The checks both request use cases share, in front of anything they look up or send. */
function registerRequestGate(builder: ContainerBuilder): void {
	builder
		.registerAndUse(RequestGate)
		.withDependencies([
			BotCheck,
			EmailRequestLimiter,
			EmailRequestLog,
			SecretHasher,
			Clock,
			Logger,
		]);
}

/**
 * The daily job's commands, which delete the rows nobody needs any more, and the query the short
 * links' reconciliation asks which accounts still exist.
 */
function registerCleanUpUseCases(builder: ContainerBuilder): void {
	builder.registerAndUse(ListExistingAccounts).withDependencies([AccountRepository]);
	builder
		.registerAndUse(DeleteExpiredChallenges)
		.withDependencies([EmailChallengeRepository, Clock, Logger]);
	builder
		.registerAndUse(DeleteExpiredSessions)
		.withDependencies([SessionRepository, Clock, Logger]);
	builder
		.registerAndUse(DeleteOldEmailRequests)
		.withDependencies([EmailRequestLog, Clock, Logger]);
}
