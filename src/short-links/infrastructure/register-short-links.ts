import type { ContainerBuilder } from "diod";

import { Clock } from "@/shared/building-blocks";
import { Logger } from "@/shared/observability";

import { CreateShortLink } from "../application/create-short-link";
import { DeleteAccountShortLinks } from "../application/delete-account-short-links";
import { DeleteShortLink } from "../application/delete-short-link";
import { EditShortLink } from "../application/edit-short-link";
import { GetShortLink } from "../application/get-short-link";
import { ListShortLinks } from "../application/list-short-links";
import { PauseShortLink } from "../application/pause-short-link";
import { RandomSource } from "../application/random-source";
import { RedirectDirectory } from "../application/redirect-directory";
import { ResumeShortLink } from "../application/resume-short-link";
import { ShortLinkRepository } from "../application/short-link-repository";
import { CryptoRandomSource } from "./crypto-random-source";
import { D1ShortLinkRepository } from "./d1-short-link-repository";
import { KvRedirectDirectory } from "./kv-redirect-directory";

/** The bindings the short-links slice's adapters need: the database and the redirect entries' KV. */
export type ShortLinksBindings = Pick<CloudflareEnv, "DB" | "LINKS">;

/**
 * Adds the short-links slice's use cases and adapters to a container built for one request, from
 * that request's bindings (docs/decisions/0022-command-query-classes-and-diod.md). The composition
 * root registers what every slice shares, `Clock` and `Logger`.
 */
export function registerShortLinks(builder: ContainerBuilder, env: ShortLinksBindings): void {
	builder.register(ShortLinkRepository).useFactory(() => new D1ShortLinkRepository(env.DB));
	builder.register(RedirectDirectory).useFactory(() => new KvRedirectDirectory(env.LINKS));
	builder.register(RandomSource).use(CryptoRandomSource);
	registerUseCases(builder);
}

/** The use cases, with their ports in constructor order, which diod checks when it compiles. */
function registerUseCases(builder: ContainerBuilder): void {
	builder
		.registerAndUse(CreateShortLink)
		.withDependencies([ShortLinkRepository, RedirectDirectory, RandomSource, Clock, Logger]);
	for (const command of [
		EditShortLink,
		PauseShortLink,
		ResumeShortLink,
		DeleteShortLink,
		DeleteAccountShortLinks,
	]) {
		builder
			.registerAndUse(command)
			.withDependencies([ShortLinkRepository, RedirectDirectory, Clock, Logger]);
	}
	builder.registerAndUse(GetShortLink).withDependencies([ShortLinkRepository]);
	builder.registerAndUse(ListShortLinks).withDependencies([ShortLinkRepository]);
}
