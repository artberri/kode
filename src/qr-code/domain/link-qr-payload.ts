/**
 * The address a short link's QR code holds. The host is a constant, never read from the request:
 * a code made on a preview or in development still opens the production link.
 */
const LINK_QR_PREFIX = "HTTPS://KODE.EUS/Q/";

/**
 * What a short link's QR code holds: `HTTPS://KODE.EUS/Q/<CODE>`, with the link's code in
 * uppercase. A code's characters (`a-z`, `0-9`, `-`) are all in QR's alphanumeric set once
 * uppercased, so the payload is written in that mode, which gives a less dense code than the
 * lowercase address. The redirect lowercases the path, so `/Q/ABC234` reaches `/q/abc234`.
 */
export function linkQrPayload(code: string): string {
	return `${LINK_QR_PREFIX}${code.toUpperCase()}`;
}
