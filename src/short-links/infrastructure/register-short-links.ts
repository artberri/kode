import type { ContainerBuilder } from "diod";

import { Clock } from "@/shared/building-blocks";
import { EventPublisher } from "@/shared/events";
import { Logger } from "@/shared/observability";

import { AbuseReportRepository } from "../application/abuse-report-repository";
import { BlocklistFeeds } from "../application/blocklist-feeds";
import { BlocklistRepository } from "../application/blocklist-repository";
import { CreateShortLink } from "../application/create-short-link";
import { DeleteAccountShortLinks } from "../application/delete-account-short-links";
import { DeleteOldShortLinkCreations } from "../application/delete-old-short-link-creations";
import { DeleteShortLink } from "../application/delete-short-link";
import { DestinationChecker } from "../application/destination-checker";
import { EditShortLink } from "../application/edit-short-link";
import { ExportShortLinkData } from "../application/export-short-link-data";
import { FindOwnersOfShortLinks } from "../application/find-owners-of-short-links";
import { GetShortLink } from "../application/get-short-link";
import { ImportBlocklist } from "../application/import-blocklist";
import { ListShortLinkOwners } from "../application/list-short-link-owners";
import { ListShortLinks } from "../application/list-short-links";
import { PauseShortLink } from "../application/pause-short-link";
import { ProposeShortLinkCode } from "../application/propose-short-link-code";
import { RandomSource } from "../application/random-source";
import { RecheckDestinations } from "../application/recheck-destinations";
import { RedirectDirectory } from "../application/redirect-directory";
import { ReportBotCheck } from "../application/report-bot-check";
import { ReportLimiter } from "../application/report-limiter";
import { ReportShortLink } from "../application/report-short-link";
import { ResumeShortLink } from "../application/resume-short-link";
import { ShortLinkCreationLog } from "../application/short-link-creation-log";
import { ShortLinkRepository } from "../application/short-link-repository";
import { CloudflareReportLimiter } from "./cloudflare-report-limiter";
import { CryptoRandomSource } from "./crypto-random-source";
import { D1AbuseReportRepository } from "./d1-abuse-report-repository";
import { D1BlocklistRepository } from "./d1-blocklist-repository";
import { D1DestinationChecker } from "./d1-destination-checker";
import { D1ShortLinkCreationLog } from "./d1-short-link-creation-log";
import { D1ShortLinkRepository } from "./d1-short-link-repository";
import { HttpBlocklistFeeds } from "./http-blocklist-feeds";
import { KvRedirectDirectory } from "./kv-redirect-directory";
import { TurnstileReportBotCheck } from "./turnstile-report-bot-check";

/** The bindings the short-links slice's adapters need: the database and the redirect entries' KV. */
export type ShortLinksJobsBindings = Pick<CloudflareEnv, "DB" | "LINKS">;

/** What a request needs besides: the report form's per-IP limit and the bot check's secret. */
export type ShortLinksBindings = ShortLinksJobsBindings &
	Pick<CloudflareEnv, "REPORT_LIMITER" | "TURNSTILE_SECRET">;

/**
 * Adds the short-links slice's use cases and adapters to a container built for one request, from
 * that request's bindings (docs/decisions/0022-command-query-classes-and-diod.md). The composition
 * root registers what every slice shares, `Clock` and `Logger`, and the `EventPublisher` that
 * `DeleteShortLink` needs: diod's `build()` fails without it, even where no link is deleted.
 */
export function registerShortLinks(builder: ContainerBuilder, env: ShortLinksBindings): void {
	registerStores(builder, env);
	builder
		.register(ReportLimiter)
		.useFactory(() => new CloudflareReportLimiter(env.REPORT_LIMITER));
	builder
		.register(ReportBotCheck)
		.useFactory(() => new TurnstileReportBotCheck(env.TURNSTILE_SECRET));
	builder.register(RandomSource).use(CryptoRandomSource);
	builder.register(DestinationChecker).useFactory(() => new D1DestinationChecker(env.DB));
	registerUseCases(builder);
}

/**
 * Adds what the jobs Worker's nightly reconciliation needs of the short-links slice to a container
 * built for one run (docs/decisions/0024-jobs-worker.md): the accounts' links and their deletion,
 * the nightly import of the open blocklists, and the re-check of the links it leaves due.
 */
export function registerShortLinksJobs(
	builder: ContainerBuilder,
	env: ShortLinksJobsBindings,
): void {
	registerStores(builder, env);
	builder.registerAndUse(ListShortLinkOwners).withDependencies([ShortLinkRepository]);
	builder.registerAndUse(FindOwnersOfShortLinks).withDependencies([ShortLinkRepository]);
	builder
		.registerAndUse(DeleteAccountShortLinks)
		.withDependencies([
			ShortLinkRepository,
			ShortLinkCreationLog,
			RedirectDirectory,
			Clock,
			Logger,
		]);
	builder
		.registerAndUse(DeleteOldShortLinkCreations)
		.withDependencies([ShortLinkCreationLog, Clock, Logger]);
	builder.register(BlocklistRepository).useFactory(() => new D1BlocklistRepository(env.DB));
	builder.register(BlocklistFeeds).use(HttpBlocklistFeeds);
	builder
		.registerAndUse(ImportBlocklist)
		.withDependencies([BlocklistFeeds, BlocklistRepository, Clock, Logger]);
	builder.register(DestinationChecker).useFactory(() => new D1DestinationChecker(env.DB));
	builder
		.registerAndUse(RecheckDestinations)
		.withDependencies([
			ShortLinkRepository,
			RedirectDirectory,
			DestinationChecker,
			BlocklistRepository,
			Clock,
			Logger,
		]);
}

/** The D1 repository and the KV directory, over their bindings. */
function registerStores(builder: ContainerBuilder, env: ShortLinksJobsBindings): void {
	builder.register(ShortLinkRepository).useFactory(() => new D1ShortLinkRepository(env.DB));
	builder
		.register(ShortLinkCreationLog)
		.useFactory((container) => new D1ShortLinkCreationLog(env.DB, container.get(Clock)));
	builder.register(AbuseReportRepository).useFactory(() => new D1AbuseReportRepository(env.DB));
	builder.register(RedirectDirectory).useFactory(() => new KvRedirectDirectory(env.LINKS));
}

/** The use cases, with their ports in constructor order, which diod checks when it compiles. */
function registerUseCases(builder: ContainerBuilder): void {
	builder
		.registerAndUse(CreateShortLink)
		.withDependencies([
			ShortLinkRepository,
			ShortLinkCreationLog,
			RedirectDirectory,
			RandomSource,
			DestinationChecker,
			Clock,
			Logger,
		]);
	builder
		.registerAndUse(EditShortLink)
		.withDependencies([
			ShortLinkRepository,
			RedirectDirectory,
			DestinationChecker,
			Clock,
			Logger,
		]);
	for (const command of [PauseShortLink, ResumeShortLink]) {
		builder
			.registerAndUse(command)
			.withDependencies([ShortLinkRepository, RedirectDirectory, Clock, Logger]);
	}
	builder
		.registerAndUse(DeleteShortLink)
		.withDependencies([ShortLinkRepository, RedirectDirectory, EventPublisher, Clock, Logger]);
	builder
		.registerAndUse(DeleteAccountShortLinks)
		.withDependencies([
			ShortLinkRepository,
			ShortLinkCreationLog,
			RedirectDirectory,
			Clock,
			Logger,
		]);
	builder
		.registerAndUse(ReportShortLink)
		.withDependencies([
			ShortLinkRepository,
			AbuseReportRepository,
			ReportBotCheck,
			ReportLimiter,
			Clock,
			Logger,
		]);
	registerQueries(builder);
}

/** The queries, which read and change nothing. */
function registerQueries(builder: ContainerBuilder): void {
	builder.registerAndUse(GetShortLink).withDependencies([ShortLinkRepository]);
	builder.registerAndUse(ListShortLinks).withDependencies([ShortLinkRepository]);
	builder.registerAndUse(ExportShortLinkData).withDependencies([ShortLinkRepository]);
	builder.registerAndUse(ProposeShortLinkCode).withDependencies([RandomSource]);
}
