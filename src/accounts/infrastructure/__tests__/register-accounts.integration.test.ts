import { ContainerBuilder } from "diod";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { type LocalD1, startLocalD1 } from "@/shared/db/__testing__";
import { uuidv7 } from "@/shared/db/uuidv7";

import { AccountRepository } from "../../application/account-repository";
import { EmailChallengeRepository } from "../../application/email-challenge-repository";
import { SessionRepository } from "../../application/session-repository";
import { Account } from "../../domain/account";
import { emailAddress } from "../__testing__/helpers";
import { registerAccounts } from "../register-accounts";

describe("registerAccounts", () => {
	let local: LocalD1;

	beforeAll(async () => {
		local = await startLocalD1();
	});

	afterAll(async () => {
		await local.dispose();
	});

	function container() {
		const builder = new ContainerBuilder();
		registerAccounts(builder, { DB: local.binding });
		return builder.build({ autowire: false });
	}

	it("builds a container that gives each port its D1 repository", () => {
		const built = container();

		expect(built.get(AccountRepository).constructor.name).toBe("D1AccountRepository");
		expect(built.get(SessionRepository).constructor.name).toBe("D1SessionRepository");
		expect(built.get(EmailChallengeRepository).constructor.name).toBe(
			"D1EmailChallengeRepository",
		);
	});

	it("binds the repositories to the database it is given, which outlives each container", async () => {
		const account = Account.create({ id: uuidv7(), email: emailAddress("ane@kode.eus") });

		await container().get(AccountRepository).save(account);

		expect(await container().get(AccountRepository).findById(account.id)).toEqual(account);
	});
});
