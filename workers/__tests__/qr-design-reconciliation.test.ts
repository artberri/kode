// oxlint-disable import/max-dependencies -- it wires the fakes of three slices
import { describe, expect, it } from "vitest";

import { ListExistingAccounts } from "@/accounts/application/list-existing-accounts";
import { emailAddress } from "@/accounts/infrastructure/__testing__/helpers";
import { InMemoryAccountRepository } from "@/accounts/infrastructure/__testing__/in-memory-account-repository";
import { DeleteAccountQrDesigns } from "@/qr-code/application/delete-account-qr-designs";
import { ListQrDesignOwners } from "@/qr-code/application/list-qr-design-owners";
import { SaveLinkQrDesign } from "@/qr-code/application/save-link-qr-design";
import { defaultDesign } from "@/qr-code/domain/qr-design";
import { InMemoryLinkQrDesignRepository } from "@/qr-code/infrastructure/__testing__/in-memory-link-qr-design-repository";
import { FixedClock } from "@/shared/building-blocks/infrastructure/__testing__/fixed-clock";
import { InMemoryLogger } from "@/shared/observability/infrastructure/__testing__/in-memory-logger";

import { deleteOrphanedQrDesigns } from "../qr-design-reconciliation";

const NOW = new Date("2026-12-20T03:00:00.000Z");
const GONE = "0193a1b2-0000-7000-8000-0000000000f1";

/** An account that exists, its design, and the designs of an account that is gone. */
async function setup() {
	const accounts = new InMemoryAccountRepository();
	const ane = await accounts.seed(emailAddress("ane@kode.eus"), NOW);
	const designs = new InMemoryLinkQrDesignRepository();
	const clock = new FixedClock(NOW);
	const logger = new InMemoryLogger();
	const save = new SaveLinkQrDesign(designs, clock, logger);
	for (const [accountId, code] of [
		[ane.id, "anerena"],
		[GONE, "gone-1"],
		[GONE, "gone-2"],
	] as const) {
		// oxlint-disable-next-line no-await-in-loop -- saved one after the other
		await save.execute({ accountId, code, design: defaultDesign("Kaixo") });
	}
	const run = async () =>
		await deleteOrphanedQrDesigns({
			listOwners: new ListQrDesignOwners(designs),
			listExisting: new ListExistingAccounts(accounts),
			deleteDesigns: new DeleteAccountQrDesigns(designs, clock, logger),
		});
	return { ane, designs, run };
}

describe("deleteOrphanedQrDesigns", () => {
	it("deletes the designs of accounts that are gone, and keeps the rest", async () => {
		const { run, designs, ane } = await setup();

		expect(await run()).toStrictEqual({ deleted: 2 });

		expect(designs.all.map((saved) => saved.accountId)).toStrictEqual([ane.id]);
	});

	it("is safe to run twice", async () => {
		const { run, designs } = await setup();
		await run();

		expect(await run()).toStrictEqual({ deleted: 0 });

		expect(designs.all).toHaveLength(1);
	});
});
