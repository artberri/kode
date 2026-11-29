import type { DesignQrCodeResult } from "../../../application/design-qr-code";
import type { ContentProblem } from "../../../domain/qr-content";

/** The problem the result has with one field, if any. */
export function problemOf<Field extends ContentProblem["field"]>(
	result: DesignQrCodeResult,
	field: Field,
): Extract<ContentProblem, { field: Field }> | undefined {
	if (result.status !== "invalid") {
		return undefined;
	}
	return result.problems.find(
		(problem): problem is Extract<ContentProblem, { field: Field }> => problem.field === field,
	);
}
