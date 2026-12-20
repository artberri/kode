import { ContainerBuilder } from "diod";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { Clock } from "@/shared/building-blocks";
import { SystemClock } from "@/shared/building-blocks/infrastructure/system-clock";
import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";
import { Logger } from "@/shared/observability";
import { ConsoleLogger } from "@/shared/observability/infrastructure/console-logger";

import { DeleteAccountQrDesigns } from "../../application/delete-account-qr-designs";
import { ExportQrDesignData } from "../../application/export-qr-design-data";
import { GetLinkQrDesign } from "../../application/get-link-qr-design";
import { LinkQrDesignRepository } from "../../application/link-qr-design-repository";
import { ListQrDesignOwners } from "../../application/list-qr-design-owners";
import { SaveLinkQrDesign } from "../../application/save-link-qr-design";
import { defaultDesign } from "../../domain/qr-design";
import { registerQrCode, registerQrCodeJobs } from "../register-qr-code";

const ACCOUNT_ID = "0193a1b2-0000-7000-8000-0000000000aa";

describe("registerQrCode", () => {
	let d1: LocalD1;

	beforeAll(async () => {
		d1 = await startLocalD1();
	});

	afterAll(async () => {
		await d1.dispose();
	});

	function container(register: typeof registerQrCode) {
		const builder = new ContainerBuilder();
		builder.register(Clock).use(SystemClock);
		builder.register(Logger).use(ConsoleLogger);
		register(builder, { DB: d1.binding });
		return builder.build({ autowire: false });
	}

	it("gives the port its D1 adapter", () => {
		expect(container(registerQrCode).get(LinkQrDesignRepository).constructor.name).toBe(
			"D1LinkQrDesignRepository",
		);
	});

	it("builds every use case, which then save, read, export and delete a design in D1", async () => {
		const built = container(registerQrCode);

		const saved = await built
			.get(SaveLinkQrDesign)
			.execute({ accountId: ACCOUNT_ID, code: "kodea", design: defaultDesign("Kaixo") });
		const read = await built
			.get(GetLinkQrDesign)
			.execute({ accountId: ACCOUNT_ID, code: "kodea" });
		const exported = await built.get(ExportQrDesignData).execute(ACCOUNT_ID);
		const owners = await built.get(ListQrDesignOwners).execute();
		const deleted = await built.get(DeleteAccountQrDesigns).execute(ACCOUNT_ID);

		expect(saved).toStrictEqual({ status: "saved" });
		expect(read.status).toBe("saved");
		expect(exported.qrDesigns).toHaveLength(1);
		expect(owners).toStrictEqual({ status: "listed", accountIds: [ACCOUNT_ID] });
		expect(deleted).toStrictEqual({ status: "deleted", count: 1 });
	});

	it("builds the jobs' use cases from the jobs registration", () => {
		const built = container(registerQrCodeJobs);

		expect(built.get(ListQrDesignOwners)).toBeInstanceOf(ListQrDesignOwners);
		expect(built.get(DeleteAccountQrDesigns)).toBeInstanceOf(DeleteAccountQrDesigns);
	});
});
