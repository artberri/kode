import { describe, expect, it } from "vitest";

import type { EmailMessage } from "../../application/email-sender";
import { emailAddress } from "../__testing__/helpers";
import { CloudflareEmailSender } from "../cloudflare-email-sender";
import { renderEmail } from "../ui/emails/render-email";

const ORIGIN = "http://app.localhost:3000";
const MESSAGE: EmailMessage = {
	kind: "sign-in",
	to: emailAddress("ane@kode.eus"),
	link: "/hasi-saioa/egiaztatu?token=abc",
	code: "482913",
};

/** A send_email binding that keeps what it is asked to send, or throws what it is told to. */
class RecordingBinding implements SendEmail {
	readonly sent: unknown[] = [];
	#error: unknown;

	throwing(error: unknown): this {
		this.#error = error;
		return this;
	}

	async send(message: unknown): Promise<EmailSendResult> {
		if (this.#error !== undefined) {
			// oxlint-disable-next-line typescript/only-throw-error -- a binding may throw anything, and the adapter must cope
			throw this.#error;
		}
		this.sent.push(message);
		return await Promise.resolve({ messageId: "<1@kode.eus>" });
	}
}

describe("CloudflareEmailSender", () => {
	it("sends the rendered email from KODE <no-reply@kode.eus> to the message's address", async () => {
		const binding = new RecordingBinding();

		await new CloudflareEmailSender(binding, ORIGIN).send(MESSAGE);

		const { subject, text, html } = renderEmail(MESSAGE, ORIGIN);
		expect(binding.sent).toEqual([
			{
				from: { name: "KODE", email: "no-reply@kode.eus" },
				to: "ane@kode.eus",
				subject,
				text,
				html,
			},
		]);
	});

	it.each(["E_RECIPIENT_SUPPRESSED", "E_DAILY_LIMIT_EXCEEDED", "E_SENDER_NOT_VERIFIED"])(
		"answers the provider's %s as a failure with that code",
		async (code) => {
			const binding = new RecordingBinding().throwing(
				Object.assign(new Error("refused"), { code }),
			);

			expect(await new CloudflareEmailSender(binding, ORIGIN).send(MESSAGE)).toEqual({
				status: "failed",
				code,
			});
		},
	);

	it.each([
		["an error with no code", new Error("email to ane@kode.eus not allowed")],
		["a code that isn't one", Object.assign(new Error("x"), { code: "ane@kode.eus" })],
		["something that isn't an error", "ane@kode.eus"],
	])("answers %s as E_UNKNOWN, never with the error's text", async (_, error) => {
		const binding = new RecordingBinding().throwing(error);

		expect(await new CloudflareEmailSender(binding, ORIGIN).send(MESSAGE)).toEqual({
			status: "failed",
			code: "E_UNKNOWN",
		});
	});

	it("refuses an app origin that isn't a URL when it is built", () => {
		expect(() => new CloudflareEmailSender(new RecordingBinding(), "app.kode.eus")).toThrow(
			/Invalid URL/u,
		);
	});
});
