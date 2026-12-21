import type { Verdict } from "./merge-gate-rules.mts";

// How the merge gate reports a verdict (docs/decisions/0036): what to do for the FACTORY_AUTOMERGE
// mode, its label and its comment. publish-gate.sh posts them.

/** What to do with a verdict: nothing, say it, or turn on auto-merge (phase 3). */
export type GateAction = "none" | "report" | "automerge";

/** The FACTORY_AUTOMERGE modes; anything else, or nothing, is shadow. */
export type GateMode = "off" | "shadow" | "on";

export function gateMode(value?: string): GateMode {
	const mode = value?.trim().toLowerCase();
	return mode === "off" || mode === "on" ? mode : "shadow";
}

/**
 * What to do for a mode and a verdict (B6). `on` reports like `shadow` until the owner switches
 * auto-merge on (phase 3).
 */
export function gateAction(mode: string | undefined, _verdict: Verdict): GateAction {
	return gateMode(mode) === "off" ? "none" : "report";
}

/** Marks the gate's one comment on a pull request, so a later verdict edits it. */
export const COMMENT_MARKER = "<!-- merge-gate -->";
export const LABEL_WOULD_MERGE = "gate:would-merge";
export const LABEL_NEEDS_OWNER = "gate:needs-owner";

/** The label a verdict carries. */
export function gateLabel(verdict: Verdict): string {
	return verdict.verdict === "eligible" ? LABEL_WOULD_MERGE : LABEL_NEEDS_OWNER;
}

/** The gate's comment (B7): the marker, the verdict, the judged commit and every reason. */
export function renderComment(verdict: Verdict, mode?: string): string {
	const eligible = verdict.verdict === "eligible";
	const lines = [
		COMMENT_MARKER,
		eligible ? "## Merge gate: low risk" : "## Merge gate: needs the owner",
		"",
		`Judged commit \`${verdict.headSha}\`: ${String(verdict.productionLines)} lines in ${String(verdict.productionFiles)} files of production code.`,
		"",
	];
	if (eligible) {
		lines.push("Every rule passes.");
	} else {
		lines.push(...verdict.reasons.map((reason) => `- ${reason}`));
	}
	if (verdict.judge === undefined) {
		lines.push(
			"",
			verdict.judgeAsked === true
				? "The judge was asked but gave no rating: see the reasons above."
				: "No rating from the judge: it reads only what the rules let through.",
		);
	} else {
		lines.push(
			"",
			`### Judge: ${verdict.judge.risk} risk`,
			"",
			...verdict.judge.reasons.map((reason) => `- ${reason}`),
		);
	}
	lines.push(
		"",
		gateMode(mode) === "shadow"
			? "Shadow mode: this is a report, nothing merges by itself."
			: "Auto-merge is off or not yet in use: the owner merges.",
	);
	return lines.join("\n");
}
