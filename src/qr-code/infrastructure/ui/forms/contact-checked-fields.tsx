import { useCallback, useState } from "react";

import { TextField } from "@/shared/ui/text-field";

import type { DesignQrCodeResult } from "../../../application/design-qr-code";
import type { InvalidLinkReason } from "../../../domain/parse-link";
import type { ContentProblem } from "../../../domain/qr-content";

const WEBSITE_ERRORS: Record<InvalidLinkReason, string> = {
	scheme: "Webguneak http:// edo https:// izan behar du. Adibidez: kafetegia.eus",
	host: "Helbide hori ez da baliozkoa. Adibidez: kafetegia.eus",
	spaces: "Webguneak ezin du hutsunerik izan. Adibidez: kafetegia.eus",
	"too-long": "Webgune luzeegia: gehienez 1000 karaktere.",
};

function problemOf<Field extends ContentProblem["field"]>(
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

/** Says a half-typed value is wrong only once its field is left. */
function useLeft() {
	const [left, setLeft] = useState(false);
	const leave = useCallback(() => {
		setLeft(true);
	}, []);
	return [left, leave] as const;
}

/** A card's email, by E-maila's rule, called wrong once left. */
export function EmailField({
	value,
	onChange,
	result,
}: {
	readonly value: string;
	readonly onChange: (value: string) => void;
	readonly result: DesignQrCodeResult;
}) {
	const [left, leave] = useLeft();
	const refused = left && problemOf(result, "email") !== undefined;
	return (
		<TextField
			id="contact-email"
			label="Posta"
			optional
			type="email"
			inputMode="email"
			autoComplete="email"
			value={value}
			onChange={onChange}
			onBlur={leave}
			placeholder="miren@kafetegia.eus"
			error={
				refused ? "Helbide hori ez da baliozkoa. Adibidez: izena@domeinua.eus" : undefined
			}
		/>
	);
}

/** A card's website, by Esteka's rule. */
export function WebsiteField({
	value,
	onChange,
	result,
}: {
	readonly value: string;
	readonly onChange: (value: string) => void;
	readonly result: DesignQrCodeResult;
}) {
	const [left, leave] = useLeft();
	const problem = problemOf(result, "website");
	// "kafetegia" is a host without a dot until ".eus" is typed: only call it wrong once left.
	const shown = problem !== undefined && (left || problem.reason !== "host");
	return (
		<TextField
			id="contact-website"
			label="Webgunea"
			optional
			inputMode="url"
			autoComplete="url"
			prefix="https://"
			value={value}
			onChange={onChange}
			onBlur={leave}
			placeholder="kafetegia.eus"
			{...(shown
				? { error: WEBSITE_ERRORS[problem.reason] }
				: { hint: "https:// gehituko diogu hasieran. Adibidez: kafetegia.eus" })}
		/>
	);
}
