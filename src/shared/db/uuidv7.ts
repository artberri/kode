/**
 * A UUIDv7 (RFC 9562): the Unix time in milliseconds in its first 48 bits, then the version, 74
 * random bits and the variant. Ids made in a later millisecond sort after earlier ones, so a table
 * keyed by them can order and paginate by creation time (docs/decisions/0011-drizzle-d1.md). Runs
 * on Node and workerd alike, through Web Crypto.
 */
export function uuidv7(now: number = Date.now()): string {
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	let time = now;
	for (let index = 5; index >= 0; index -= 1) {
		bytes[index] = time % 256;
		time = Math.floor(time / 256);
	}
	bytes[6] = 0x70 | ((bytes[6] ?? 0) & 0x0f);
	bytes[8] = 0x80 | ((bytes[8] ?? 0) & 0x3f);
	const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
	return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
