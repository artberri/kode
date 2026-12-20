import type { QrEncodingMode, QrMatrix } from "../domain/qr-matrix";

/** Turns text into the module matrix of a QR code. */
export interface QrMatrixEncoder {
	/** Writes the text in `byte` mode unless told otherwise. */
	encode(text: string, mode?: QrEncodingMode): QrMatrix;
}
