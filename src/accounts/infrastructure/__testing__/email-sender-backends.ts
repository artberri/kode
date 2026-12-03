import { fileURLToPath } from "node:url";

import { getPlatformProxy } from "wrangler";

import type { EmailSender } from "../../application/email-sender";
import type { EmailAddress } from "../../domain/email-address";
import { CloudflareEmailSender } from "../cloudflare-email-sender";
import { emailAddress } from "./helpers";
import { InMemoryEmailSender } from "./in-memory-email-sender";

// What the email sender's contract test runs against: the fake and the Cloudflare adapter on the
// local send_email simulator, so the fake the acceptance tests use can't drift from the binding.

/** A sender opened for one suite. */
export interface OpenEmailBackend {
	readonly sender: EmailSender;
	/** An address the sender delivers to. */
	readonly deliverable: EmailAddress;
	/** Makes the provider refuse the next send, and gives the address to send it to. */
	refuseNext(): EmailAddress;
	dispose(): Promise<void>;
}

export interface EmailBackend {
	readonly name: string;
	open(): Promise<OpenEmailBackend>;
}

const ANE = emailAddress("ane@kode.eus");

const inMemory: EmailBackend = {
	name: "in memory",
	open: async () => {
		const sender = new InMemoryEmailSender();
		return await Promise.resolve({
			sender,
			deliverable: ANE,
			refuseNext: () => {
				sender.failWith("E_RECIPIENT_SUPPRESSED");
				return ANE;
			},
			dispose: async () => {
				await Promise.resolve();
			},
		});
	},
};

const cloudflare: EmailBackend = {
	name: "Cloudflare",
	open: async () => {
		// The binding in this config delivers only to ane@kode.eus, as the free plan delivers only
		// to verified addresses, so a send to anyone else is refused.
		const proxy = await getPlatformProxy<{ EMAIL: SendEmail }>({
			configPath: fileURLToPath(new URL("wrangler.email.jsonc", import.meta.url)),
			persist: false,
		});
		return {
			sender: new CloudflareEmailSender(proxy.env.EMAIL, "http://app.localhost:3000"),
			deliverable: ANE,
			refuseNext: () => emailAddress("miren@kode.eus"),
			dispose: proxy.dispose,
		};
	},
};

/** Every sender the contract test runs against. */
export const EMAIL_BACKENDS: readonly EmailBackend[] = [inMemory, cloudflare];
