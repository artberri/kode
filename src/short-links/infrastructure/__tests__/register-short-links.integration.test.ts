import { ContainerBuilder } from "diod";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { Clock } from "@/shared/building-blocks";
import { SystemClock } from "@/shared/building-blocks/infrastructure/system-clock";
import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";
import { EventPublisher } from "@/shared/events";
import { RecordingEventPublisher } from "@/shared/events/infrastructure/__testing__/recording-event-publisher";
import { Logger } from "@/shared/observability";
import { ConsoleLogger } from "@/shared/observability/infrastructure/console-logger";

import { AbuseReportRepository } from "../../application/abuse-report-repository";
import { CreateShortLink } from "../../application/create-short-link";
import { DeleteAccountShortLinks } from "../../application/delete-account-short-links";
import { DeleteOldShortLinkCreations } from "../../application/delete-old-short-link-creations";
import { DeleteShortLink } from "../../application/delete-short-link";
import { EditShortLink } from "../../application/edit-short-link";
import { ExportShortLinkData } from "../../application/export-short-link-data";
import { GetShortLink } from "../../application/get-short-link";
import { ListShortLinkOwners } from "../../application/list-short-link-owners";
import { ListShortLinks } from "../../application/list-short-links";
import { PauseShortLink } from "../../application/pause-short-link";
import { RandomSource } from "../../application/random-source";
import { RedirectDirectory } from "../../application/redirect-directory";
import { ReportShortLink } from "../../application/report-short-link";
import { ResumeShortLink } from "../../application/resume-short-link";
import { ShortLinkRepository } from "../../application/short-link-repository";
import { startLocalKv } from "../__testing__/redirect-directory-backends";
import { registerShortLinks, registerShortLinksJobs } from "../register-short-links";

const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";

describe("registerShortLinks", () => {
	let d1: LocalD1;
	let kv: Awaited<ReturnType<typeof startLocalKv>>;

	beforeAll(async () => {
		[d1, kv] = await Promise.all([startLocalD1(), startLocalKv()]);
	});

	afterAll(async () => {
		await Promise.all([d1.dispose(), kv.dispose()]);
	});

	function container() {
		const builder = new ContainerBuilder();
		// What the composition roots register for every slice.
		builder.register(Clock).use(SystemClock);
		builder.register(Logger).use(ConsoleLogger);
		builder.register(EventPublisher).use(RecordingEventPublisher);
		registerShortLinks(builder, {
			DB: d1.binding,
			LINKS: kv.binding,
			REPORT_LIMITER: { limit: async () => await Promise.resolve({ success: true }) },
			TURNSTILE_SECRET: "secret",
		});
		return builder.build({ autowire: false });
	}

	it("gives each port its Cloudflare adapter", () => {
		const built = container();

		expect(built.get(ShortLinkRepository).constructor.name).toBe("D1ShortLinkRepository");
		expect(built.get(RedirectDirectory).constructor.name).toBe("KvRedirectDirectory");
		expect(built.get(AbuseReportRepository).constructor.name).toBe("D1AbuseReportRepository");
		expect(built.get(RandomSource).constructor.name).toBe("CryptoRandomSource");
	});

	it("builds every use case with the ports it needs", () => {
		const built = container();

		expect(built.get(CreateShortLink)).toBeInstanceOf(CreateShortLink);
		expect(built.get(EditShortLink)).toBeInstanceOf(EditShortLink);
		expect(built.get(PauseShortLink)).toBeInstanceOf(PauseShortLink);
		expect(built.get(ResumeShortLink)).toBeInstanceOf(ResumeShortLink);
		expect(built.get(DeleteShortLink)).toBeInstanceOf(DeleteShortLink);
		expect(built.get(ReportShortLink)).toBeInstanceOf(ReportShortLink);
		expect(built.get(GetShortLink)).toBeInstanceOf(GetShortLink);
		expect(built.get(ListShortLinks)).toBeInstanceOf(ListShortLinks);
		expect(built.get(DeleteAccountShortLinks)).toBeInstanceOf(DeleteAccountShortLinks);
		expect(built.get(ExportShortLinkData)).toBeInstanceOf(ExportShortLinkData);
	});

	it("creates a link in D1 and its redirect entry in KV, which another container reads", async () => {
		const created = await container()
			.get(CreateShortLink)
			.execute({ accountId: ACCOUNT_ID, destination: "example.com/azoka", code: "azoka" });

		expect(created).toEqual({ status: "created", code: "azoka" });
		expect(
			await container().get(GetShortLink).execute({ accountId: ACCOUNT_ID, code: "azoka" }),
		).toMatchObject({ status: "found" });
		expect(await kv.binding.get("azoka", "json")).toMatchObject({
			v: 1,
			destination: "https://example.com/azoka",
			status: "active",
		});
	});
});

describe("registerShortLinksJobs", () => {
	let d1: LocalD1;
	let kv: Awaited<ReturnType<typeof startLocalKv>>;

	beforeAll(async () => {
		[d1, kv] = await Promise.all([startLocalD1(), startLocalKv()]);
	});

	afterAll(async () => {
		await Promise.all([d1.dispose(), kv.dispose()]);
	});

	it("builds the reconciliation's use cases over D1 and KV", () => {
		const builder = new ContainerBuilder();
		builder.register(Clock).use(SystemClock);
		builder.register(Logger).use(ConsoleLogger);
		registerShortLinksJobs(builder, { DB: d1.binding, LINKS: kv.binding });
		const built = builder.build({ autowire: false });

		expect(built.get(ListShortLinkOwners)).toBeInstanceOf(ListShortLinkOwners);
		expect(built.get(DeleteAccountShortLinks)).toBeInstanceOf(DeleteAccountShortLinks);
		expect(built.get(DeleteOldShortLinkCreations)).toBeInstanceOf(DeleteOldShortLinkCreations);
		expect(built.get(RedirectDirectory).constructor.name).toBe("KvRedirectDirectory");
	});
});
