import type { DesignQrCodeResult } from "../../../application/design-qr-code";

/**
 * Says how much to cut from a field whose code would go over the byte limit, as "Testu" or
 * "Mezu luzeegia …". Cutting n characters cuts at least n bytes, so saying the excess in bytes as
 * characters is always enough.
 */
export function tooLongError(result: DesignQrCodeResult, noun: string): string | undefined {
	if (result.status !== "invalid") {
		return undefined;
	}
	const tooLong = result.problems.find((problem) => problem.field === "payload");
	return tooLong === undefined
		? undefined
		: `${noun} luzeegia QR baterako: kendu ${String(tooLong.excessBytes)} karaktere.`;
}
