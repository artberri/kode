import type { ContainerBuilder } from "diod";

import { Clock } from "@/shared/building-blocks";
import { Logger } from "@/shared/observability";

import { DeleteAccountQrDesigns } from "../application/delete-account-qr-designs";
import { DeleteLinkQrDesign } from "../application/delete-link-qr-design";
import { ExportQrDesignData } from "../application/export-qr-design-data";
import { GetLinkQrDesign } from "../application/get-link-qr-design";
import { LinkQrDesignRepository } from "../application/link-qr-design-repository";
import { ListLinkQrDesigns } from "../application/list-link-qr-designs";
import { ListQrDesignOwners } from "../application/list-qr-design-owners";
import { SaveLinkQrDesign } from "../application/save-link-qr-design";
import { D1LinkQrDesignRepository } from "./d1-link-qr-design-repository";

/** The binding the qr-code slice's adapters need: the database. */
export type QrCodeBindings = Pick<CloudflareEnv, "DB">;

/**
 * Adds the qr-code slice's use cases and adapters to a container built for one request, from that
 * request's bindings (docs/decisions/0022-command-query-classes-and-diod.md). The composition root
 * registers what every slice shares, `Clock` and `Logger`.
 */
export function registerQrCode(builder: ContainerBuilder, env: QrCodeBindings): void {
	registerQrCodeJobs(builder, env);
	builder
		.registerAndUse(SaveLinkQrDesign)
		.withDependencies([LinkQrDesignRepository, Clock, Logger]);
	builder.registerAndUse(GetLinkQrDesign).withDependencies([LinkQrDesignRepository]);
	builder.registerAndUse(ListLinkQrDesigns).withDependencies([LinkQrDesignRepository]);
	builder.registerAndUse(ExportQrDesignData).withDependencies([LinkQrDesignRepository]);
}

/**
 * Adds what the jobs Worker's nightly reconciliation needs of the qr-code slice to a container
 * built for one run (docs/decisions/0024-jobs-worker.md): the accounts' designs and their deletion.
 * `registerQrCode` includes them, so a container takes one of the two.
 */
export function registerQrCodeJobs(builder: ContainerBuilder, env: QrCodeBindings): void {
	builder.register(LinkQrDesignRepository).useFactory(() => new D1LinkQrDesignRepository(env.DB));
	builder.registerAndUse(ListQrDesignOwners).withDependencies([LinkQrDesignRepository]);
	builder
		.registerAndUse(DeleteAccountQrDesigns)
		.withDependencies([LinkQrDesignRepository, Clock, Logger]);
	builder
		.registerAndUse(DeleteLinkQrDesign)
		.withDependencies([LinkQrDesignRepository, Clock, Logger]);
}
