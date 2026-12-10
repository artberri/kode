import { ContainerBuilder } from "diod";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { Clock } from "@/shared/building-blocks";
import { SystemClock } from "@/shared/building-blocks/infrastructure/system-clock";
import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";
import { uuidv7 } from "@/shared/db/uuidv7";
import { EventPublisher } from "@/shared/events";
import { InProcessEventPublisher } from "@/shared/events/infrastructure/in-process-event-publisher";
import { Logger } from "@/shared/observability";
import { ConsoleLogger } from "@/shared/observability/infrastructure/console-logger";

import { AccountRepository } from "../../application/account-repository";
import { BotCheck } from "../../application/bot-check";
import { CodeGuessLimiter } from "../../application/code-guess-limiter";
import { CompleteChallengeByCode } from "../../application/complete-challenge-by-code";
import { CompleteEmailChange } from "../../application/complete-email-change";
import { CompleteReauthentication } from "../../application/complete-reauthentication";
import { CurrentSession } from "../../application/current-session";
import { DeleteAccount } from "../../application/delete-account";
import { DeleteExpiredChallenges } from "../../application/delete-expired-challenges";
import { DeleteExpiredSessions } from "../../application/delete-expired-sessions";
import { DeleteOldEmailRequests } from "../../application/delete-old-email-requests";
import { EmailChallengeRepository } from "../../application/email-challenge-repository";
import { EmailRequestLimiter } from "../../application/email-request-limiter";
import { EmailRequestLog } from "../../application/email-request-log";
import { EmailSender } from "../../application/email-sender";
import { ExportAccountData } from "../../application/export-account-data";
import { ListExistingAccounts } from "../../application/list-existing-accounts";
import { RequestEmailChange } from "../../application/request-email-change";
import { RequestSignIn } from "../../application/request-sign-in";
import { RequestSignUp } from "../../application/request-sign-up";
import { SecretHasher } from "../../application/secret-hasher";
import { SessionRepository } from "../../application/session-repository";
import { SignOut } from "../../application/sign-out";
import { StartReauthentication } from "../../application/start-reauthentication";
import { Account } from "../../domain/account";
import { TERMS_VERSION } from "../../domain/terms";
import { emailAddress } from "../__testing__/helpers";
import { registerAccounts, registerAccountsJobs } from "../register-accounts";

describe("registerAccounts", () => {
	let local: LocalD1;

	beforeAll(async () => {
		local = await startLocalD1();
	});

	afterAll(async () => {
		await local.dispose();
	});

	/** A send_email binding that sends nothing: these tests check the wiring, not the sending. */
	const email: SendEmail = {
		send: async () => await Promise.resolve({ messageId: "<1@kode.eus>" }),
	};

	/** A rate-limiting binding that allows everything: these tests check the wiring, not the limits. */
	const limiter: RateLimit = {
		limit: async () => await Promise.resolve({ success: true }),
	};

	function container() {
		const builder = new ContainerBuilder();
		// What the composition roots register for every slice.
		builder.register(Clock).use(SystemClock);
		builder.register(Logger).use(ConsoleLogger);
		builder
			.register(EventPublisher)
			.useFactory((built) => new InProcessEventPublisher({}, built.get(Logger)));
		registerAccounts(builder, {
			DB: local.binding,
			EMAIL: email,
			APP_ORIGIN: "http://app.localhost:3000",
			CHALLENGE_SECRET: "test-secret",
			TURNSTILE_SECRET: "test-turnstile-secret",
			EMAIL_REQUEST_LIMITER: limiter,
			CODE_GUESS_LIMITER: limiter,
		});
		return builder.build({ autowire: false });
	}

	it("builds a container that gives each port its D1 repository", () => {
		const built = container();

		expect(built.get(AccountRepository).constructor.name).toBe("D1AccountRepository");
		expect(built.get(SessionRepository).constructor.name).toBe("D1SessionRepository");
		expect(built.get(EmailChallengeRepository).constructor.name).toBe(
			"D1EmailChallengeRepository",
		);
		expect(built.get(EmailRequestLog).constructor.name).toBe("D1EmailRequestLog");
	});

	it("gives the email sender, the secret hasher and the bot check their Cloudflare adapters", () => {
		const built = container();

		expect(built.get(EmailSender).constructor.name).toBe("CloudflareEmailSender");
		expect(built.get(SecretHasher).constructor.name).toBe("WebCryptoSecretHasher");
		expect(built.get(BotCheck).constructor.name).toBe("TurnstileBotCheck");
	});

	it("gives both per-IP limits the rate-limiting binding's adapter", () => {
		const built = container();

		expect(built.get(EmailRequestLimiter).constructor.name).toBe("CloudflareRateLimiter");
		expect(built.get(CodeGuessLimiter).constructor.name).toBe("CloudflareRateLimiter");
	});

	it("builds every use case with the ports it needs", () => {
		const built = container();

		expect(built.get(RequestSignUp)).toBeInstanceOf(RequestSignUp);
		expect(built.get(RequestSignIn)).toBeInstanceOf(RequestSignIn);
		expect(built.get(ExportAccountData)).toBeInstanceOf(ExportAccountData);
		expect(built.get(CompleteChallengeByCode)).toBeInstanceOf(CompleteChallengeByCode);
		expect(built.get(SignOut)).toBeInstanceOf(SignOut);
		expect(built.get(CurrentSession)).toBeInstanceOf(CurrentSession);
		expect(built.get(StartReauthentication)).toBeInstanceOf(StartReauthentication);
		expect(built.get(CompleteReauthentication)).toBeInstanceOf(CompleteReauthentication);
		expect(built.get(RequestEmailChange)).toBeInstanceOf(RequestEmailChange);
		expect(built.get(CompleteEmailChange)).toBeInstanceOf(CompleteEmailChange);
		expect(built.get(DeleteAccount)).toBeInstanceOf(DeleteAccount);
	});

	it("binds the repositories to the database it is given, which outlives each container", async () => {
		const account = Account.create({
			termsVersion: TERMS_VERSION,
			id: uuidv7(),
			email: emailAddress("ane@kode.eus"),
			now: new Date(),
		});

		await container().get(AccountRepository).save(account);

		expect(await container().get(AccountRepository).findById(account.id)).toEqual(account);
	});
});

describe("registerAccountsJobs", () => {
	let local: LocalD1;

	beforeAll(async () => {
		local = await startLocalD1();
	});

	afterAll(async () => {
		await local.dispose();
	});

	/** The jobs Worker's container, which has the database and nothing else of the slice's bindings. */
	function container() {
		const builder = new ContainerBuilder();
		builder.register(Clock).use(SystemClock);
		builder.register(Logger).use(ConsoleLogger);
		registerAccountsJobs(builder, { DB: local.binding });
		return builder.build({ autowire: false });
	}

	it("builds the daily jobs over the D1 repositories, with no email binding or secret", () => {
		const built = container();

		expect(built.get(DeleteExpiredChallenges)).toBeInstanceOf(DeleteExpiredChallenges);
		expect(built.get(DeleteExpiredSessions)).toBeInstanceOf(DeleteExpiredSessions);
		expect(built.get(DeleteOldEmailRequests)).toBeInstanceOf(DeleteOldEmailRequests);
		expect(built.get(ListExistingAccounts)).toBeInstanceOf(ListExistingAccounts);
		expect(built.get(SessionRepository).constructor.name).toBe("D1SessionRepository");
	});
});
