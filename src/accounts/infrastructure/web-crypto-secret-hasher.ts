import type { SecretHasher } from "../application/secret-hasher";
import type { EmailAddress } from "../domain/email-address";

const encoder = new TextEncoder();

function hex(buffer: ArrayBuffer): string {
	return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join(
		"",
	);
}

/**
 * SHA-256 for session secrets and HMAC-SHA-256 for codes and addresses, with the Web Crypto API
 * that Node and `workerd` both provide. The key is a Worker secret.
 */
export class WebCryptoSecretHasher implements SecretHasher {
	readonly #key: Promise<CryptoKey>;

	constructor(codeSecret: string) {
		this.#key = crypto.subtle.importKey(
			"raw",
			encoder.encode(codeSecret),
			{ name: "HMAC", hash: "SHA-256" },
			false,
			["sign"],
		);
	}

	async hashToken(token: string): Promise<string> {
		return hex(await crypto.subtle.digest("SHA-256", encoder.encode(token)));
	}

	async hmacCode(code: string): Promise<string> {
		return await this.#hmac(code);
	}

	// An address always holds an @ and a code never does, so the two can't share a hash.
	async hmacAddress(address: EmailAddress): Promise<string> {
		return await this.#hmac(address);
	}

	async #hmac(value: string): Promise<string> {
		return hex(await crypto.subtle.sign("HMAC", await this.#key, encoder.encode(value)));
	}
}
