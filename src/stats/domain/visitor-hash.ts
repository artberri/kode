/** How many hex characters of the digest a hit keeps. */
const HASH_LENGTH = 32;

/**
 * The daily visitor hash of STATS_PRIVACY.md: `hash(salt + ip + user_agent + link id)`. The IP
 * address and the user agent are read here, in memory, and only the hash leaves. Once the day's
 * salt is gone, nobody can tell whose it was.
 */
export async function visitorHash(
	salt: string,
	ipAddress: string,
	userAgent: string,
	shortLinkId: string,
): Promise<string> {
	const bytes = new TextEncoder().encode(
		[salt, ipAddress, userAgent, shortLinkId].join("\u0000"),
	);
	const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
	return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0"))
		.join("")
		.slice(0, HASH_LENGTH);
}
