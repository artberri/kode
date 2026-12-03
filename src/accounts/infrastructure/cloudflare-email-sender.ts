import type { EmailMessage, EmailSender, EmailSendResult } from "../application/email-sender";
import { renderEmail } from "./ui/emails/render-email";

/** The one sender the binding allows (wrangler.jsonc, `allowed_sender_addresses`). */
const FROM = { name: "KODE", email: "no-reply@kode.eus" } as const;

/** What a provider error code looks like: `E_RECIPIENT_SUPPRESSED`, `E_DAILY_LIMIT_EXCEEDED`. */
const ERROR_CODE = /^E_[A-Z0-9_]+$/u;

/**
 * The provider's code for a refused send, safe to log: an error's message can hold the address
 * (the local simulator's says "email to ane@kode.eus not allowed"), so only a well-formed code
 * gets through, and anything else is `E_UNKNOWN`.
 */
function errorCode(error: unknown): string {
	if (typeof error === "object" && error !== null && "code" in error) {
		const { code } = error;
		if (typeof code === "string" && ERROR_CODE.test(code)) {
			return code;
		}
	}
	return "E_UNKNOWN";
}

/**
 * Sends the sign-in emails through Cloudflare Email Sending's `send_email` binding
 * (docs/decisions/0009-cloudflare-email-sending.md), with their links on the dashboard's origin it
 * is given, read from the Worker's config, never from a request.
 */
export class CloudflareEmailSender implements EmailSender {
	readonly #binding: SendEmail;
	readonly #appOrigin: string;

	constructor(binding: SendEmail, appOrigin: string) {
		this.#binding = binding;
		// Fails when the container is built, not when the first email goes out.
		this.#appOrigin = new URL(appOrigin).origin;
	}

	async send(message: EmailMessage): Promise<EmailSendResult> {
		const { subject, text, html } = renderEmail(message, this.#appOrigin);
		try {
			await this.#binding.send({ from: FROM, to: message.to, subject, text, html });
		} catch (error) {
			// The use case logs the code; the error's message, which may hold the address, goes nowhere.
			return { status: "failed", code: errorCode(error) };
		}
		return { status: "sent" };
	}
}
