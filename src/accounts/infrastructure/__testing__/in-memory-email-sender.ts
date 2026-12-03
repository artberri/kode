import type { EmailMessage, EmailSender, EmailSendResult } from "../../application/email-sender";

/** An email sender that keeps the messages instead of sending them, and can be told to fail. */
export class InMemoryEmailSender implements EmailSender {
	readonly sent: EmailMessage[] = [];
	#failure: string | undefined;

	/** Refuses every later message with this provider error code. */
	failWith(code: string): void {
		this.#failure = code;
	}

	async send(message: EmailMessage): Promise<EmailSendResult> {
		if (this.#failure !== undefined) {
			return await Promise.resolve({ status: "failed", code: this.#failure });
		}
		this.sent.push(message);
		return await Promise.resolve({ status: "sent" });
	}
}
