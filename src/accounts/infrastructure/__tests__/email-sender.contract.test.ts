import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { EmailMessage, EmailSendResult } from "../../application/email-sender";
import type { EmailAddress } from "../../domain/email-address";
import { EMAIL_BACKENDS, type OpenEmailBackend } from "../__testing__/email-sender-backends";

const KINDS = ["sign-up", "sign-in", "sign-in-existing", "no-account"] as const;

function messageOf(kind: (typeof KINDS)[number], to: EmailAddress): EmailMessage {
	if (kind === "no-account") {
		return { kind, to, link: "/izena-eman" };
	}
	return { kind, to, link: "/hasi-saioa/egiaztatu?token=abc", code: "482913" };
}

function failureCode(result: EmailSendResult): string {
	if (result.status !== "failed") {
		throw new Error("Expected the send to fail");
	}
	return result.code;
}

describe.each(EMAIL_BACKENDS)("EmailSender, $name", (backend) => {
	let open: OpenEmailBackend;

	beforeAll(async () => {
		open = await backend.open();
	});

	afterAll(async () => {
		await open.dispose();
	});

	it.each(KINDS)("sends a %s email", async (kind) => {
		expect(await open.sender.send(messageOf(kind, open.deliverable))).toEqual({
			status: "sent",
		});
	});

	it("answers a send the provider refuses as failed, with an error code and no address", async () => {
		const to = open.refuseNext();

		const result = await open.sender.send(messageOf("sign-in", to));

		expect(failureCode(result)).toMatch(/^E_[A-Z0-9_]+$/u);
		expect(JSON.stringify(result)).not.toContain(to);
	});
});
