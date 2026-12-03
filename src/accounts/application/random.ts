import { drawChallengeCode } from "../domain/challenge-code";

/** A random 32-bit unsigned integer, from the platform's cryptographic source. */
function randomUint32(): number {
	const [value = 0] = crypto.getRandomValues(new Uint32Array(1));
	return value;
}

/** 32 random bytes, base64url without padding. */
function randomToken(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(32));
	return btoa(String.fromCodePoint(...bytes))
		.replaceAll("+", "-")
		.replaceAll("/", "_")
		.replace(/=+$/u, "");
}

/** The secret a new session's cookie holds: 32 random bytes, which only the browser keeps as is. */
export function newSessionSecret(): string {
	return randomToken();
}

/** The two secrets a new email challenge sends: its link's token and its 6-digit code. */
export function newChallengeSecrets(): { readonly token: string; readonly code: string } {
	return { token: randomToken(), code: drawChallengeCode(randomUint32) };
}
