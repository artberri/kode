import type { DesignQrCodeResult } from "../../../application/design-qr-code";

/** A field's own "too long" message, whole, with the characters to cut as `excess`. */
export type TooLongMessage = (inputs: { readonly excess: string }) => string;

/**
 * Says how much to cut from a field whose code would go over the byte limit, in the field's own
 * message. Cutting n characters cuts at least n bytes, so saying the excess in bytes as characters
 * is always enough.
 */
export function tooLongError(
	result: DesignQrCodeResult,
	message: TooLongMessage,
): string | undefined {
	if (result.status !== "invalid") {
		return undefined;
	}
	const tooLong = result.problems.find((problem) => problem.field === "payload");
	return tooLong === undefined ? undefined : message({ excess: String(tooLong.excessBytes) });
}
