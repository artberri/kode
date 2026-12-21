import { NOT_OPTED_IN, type Verdict } from "./merge-gate-rules.mts";

// The merge gate's judge (docs/decisions/0036): a fresh Claude with no tools rates the risk of a pull
// request the rules find eligible, or would but for its plan's opt-in. These pure functions build its prompt, check its answer and
// combine it with the rules' verdict (B5); merge-gate.mts runs them and the workflow runs the judge.

/** A diff longer than this isn't sent: the pull request needs the owner instead. */
export const MAX_DIFF_CHARS = 120_000;

export type JudgeRisk = "low" | "medium" | "high";

export interface JudgeAnswer {
	risk: JudgeRisk;
	reasons: string[];
}

const MAX_REASONS = 5;
const MAX_REASON_CHARS = 300;
/** Put after an @, it keeps a reason from mentioning, and so notifying, anyone. */
const ZERO_WIDTH_SPACE = String.fromCodePoint(0x20_0b);

/**
 * A reason as it can go into a public comment: one line, short, with no mention that would notify
 * anyone and no markup that could hide text or fake the gate's marker.
 */
function cleanReason(reason: string): string {
	const line = reason.replaceAll(/\s+/gu, " ").trim();
	const short = line.length > MAX_REASON_CHARS ? `${line.slice(0, MAX_REASON_CHARS - 1)}…` : line;
	return short.replaceAll("@", `@${ZERO_WIDTH_SPACE}`).replaceAll("<", "&lt;");
}

/** The judge's answer, or undefined when there is none or it doesn't match the schema. */
export function parseJudge(raw: string | undefined): JudgeAnswer | undefined {
	if (raw === undefined || raw.trim() === "") {
		return undefined;
	}
	let value: unknown;
	try {
		value = JSON.parse(raw) as unknown;
	} catch {
		return undefined;
	}
	if (typeof value !== "object" || value === null) {
		return undefined;
	}
	const { risk, reasons } = value as { risk?: unknown; reasons?: unknown };
	if (risk !== "low" && risk !== "medium" && risk !== "high") {
		return undefined;
	}
	if (
		!Array.isArray(reasons) ||
		reasons.length === 0 ||
		!reasons.every((reason): reason is string => typeof reason === "string")
	) {
		return undefined;
	}
	return { risk, reasons: reasons.slice(0, MAX_REASONS).map((reason) => cleanReason(reason)) };
}

/** The phase's section of a plan: from its `## Phase <n>:` heading to the next level-2 heading. */
export function phaseSection(planText: string, phase: number): string | undefined {
	const lines = planText.split("\n");
	const start = lines.findIndex((line) => line.startsWith(`## Phase ${String(phase)}:`));
	if (start === -1) {
		return undefined;
	}
	const end = lines.findIndex((line, index) => index > start && line.startsWith("## "));
	return lines
		.slice(start, end === -1 ? undefined : end)
		.join("\n")
		.trim();
}

/**
 * The judge's prompt: the template from main with the phase and the diff put in, each fenced by a
 * nonce the diff can't know, so text in it can't close its own fence. A diff that couldn't be read
 * (GitHub refuses very large ones) or is too long to send gives the reason it was skipped instead.
 */
export function judgePrompt(
	template: string,
	input: { phase: string | undefined; diff: string | undefined; nonce: string },
): { prompt: string } | { skipped: string } {
	const { diff } = input;
	if (diff === undefined) {
		return { skipped: "the diff couldn't be read for the judge" };
	}
	if (diff.length > MAX_DIFF_CHARS) {
		return {
			skipped: `the diff is ${String(diff.length)} characters, too long for the judge (${String(MAX_DIFF_CHARS)})`,
		};
	}
	const fence = (name: string, body: string): string =>
		`<${name}-${input.nonce}>\n${body}\n</${name}-${input.nonce}>`;
	return {
		prompt: template
			.replaceAll("{{NONCE}}", input.nonce)
			.replace("{{PHASE}}", () =>
				fence("phase", input.phase ?? "(the phase wasn't found in its plan)"),
			)
			.replace("{{DIFF}}", () => fence("diff", diff)),
	};
}

/**
 * Whether the judge rates a verdict: an eligible one, or one whose only reason is that its plan
 * hasn't opted in, so the shadow data covers the judge before any plan opts in.
 */
export function needsJudge(verdict: Verdict): boolean {
	return verdict.reasons.every((reason) => reason === NOT_OPTED_IN);
}

/**
 * The rules' verdict combined with the judge's answer (B5): the higher risk wins, so a pull request
 * stays eligible only when the judge says low. A missing or invalid answer, or a judge that didn't
 * run (`skipped`, with why), means the owner. A verdict the judge doesn't rate is kept as it is.
 */
export function combine(verdict: Verdict, raw: string | undefined, skipped?: string): Verdict {
	if (!needsJudge(verdict)) {
		return verdict;
	}
	const asked: Verdict = { ...verdict, judgeAsked: true };
	const refuse = (reason: string): Verdict => ({
		...asked,
		verdict: "needs-owner",
		reasons: [...verdict.reasons, reason],
	});
	if (skipped !== undefined) {
		return refuse(skipped);
	}
	const judge = parseJudge(raw);
	if (judge === undefined) {
		return refuse("the judge gave no valid answer");
	}
	return judge.risk === "low"
		? { ...asked, judge }
		: { ...refuse(`the judge rates the risk ${judge.risk}`), judge };
}
