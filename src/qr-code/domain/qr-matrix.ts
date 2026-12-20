/** The modules of a QR code, row by row: `true` is a dark module. Always square. */
export type QrMatrix = readonly (readonly boolean[])[];

/**
 * How a payload is written into a code: `byte` takes any text, as UTF-8 bytes; `alphanumeric`
 * takes only `0-9 A-Z space $ % * + - . / :`, in a less dense code.
 */
export type QrEncodingMode = "alphanumeric" | "byte";

/** The 7 × 7 finder patterns sit in the top-left, top-right and bottom-left corners. */
export const FINDER_SIZE = 7;

export function isInFinder(row: number, column: number, size: number): boolean {
	const top = row < FINDER_SIZE;
	const left = column < FINDER_SIZE;
	return (
		(top && left) ||
		(top && column >= size - FINDER_SIZE) ||
		(left && row >= size - FINDER_SIZE)
	);
}
