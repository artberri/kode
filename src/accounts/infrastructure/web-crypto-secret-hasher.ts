import type { SecretHasher } from "../application/secret-hasher";

const encoder = new TextEncoder();

function hex(buffer: ArrayBuffer): string {
	return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join(
		"",
	);
}

/**
 * SHA-256 for session secrets and HMAC-SHA-256 for codes, with the Web Crypto API that Node and
 * `workerd` both provide. The code's key is a Worker secret.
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
		return hex(await crypto.subtle.sign("HMAC", await this.#key, encoder.encode(code)));
	}
}
