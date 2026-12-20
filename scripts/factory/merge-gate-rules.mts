import { hasAutomerge } from "./plans.mts";

// The merge gate's rules (docs/decisions/0036): pure functions over `Evidence`, the facts about a
// pull request that merge-gate-github.mts reads with gh. merge-gate.mts runs them.

/** Production code over this many changed lines needs the owner. */
export const MAX_PRODUCTION_LINES = 400;
/** Production code over this many changed files needs the owner. */
export const MAX_PRODUCTION_FILES = 15;

/** Paths that need the owner whatever their size: a prefix ending in /, or a whole path. */
export const RED_LINES: readonly string[] = [
	"infra/",
	".github/",
	".githooks/",
	".claude/",
	// .claude/skills links here, and git and the API report a file by its real path.
	".agents/skills/",
	"AGENTS.md",
	"CLAUDE.md",
	"docs/decisions/",
	"reylo/migrations/",
	"reylo/schema.sql",
	"package.json",
	"bun.lock",
	".prototools",
	"next.config.ts",
	"open-next.config.ts",
	"src/accounts/",
	"src/app/pribatutasuna/",
	"src/app/baldintzak/",
	"src/app/dashboard/(signed-in)/ezarpenak/esportatu/",
	"src/shared/ui/",
	"src/app/globals.css",
	"design-system/",
	"messages/",
	// What steers the review.
	".opencodereview/",
	"docs/KNOWN_NON_ISSUES.md",
	"docs/PRE_PR_REVIEW.md",
	// The check configs, and every script, the gate's own included.
	".oxlintrc.json",
	"tsconfig.json",
	"vitest.config.mts",
	"commitlint.config.ts",
	"scripts/",
	// What is served as it is.
	"public/",
	"ASSETS.md",
];

/** A file a pull request changes. */
export interface ChangedFile {
	path: string;
	/** Where a renamed file came from: moving a file out of a red line counts as touching it. */
	previousPath?: string;
	additions: number;
	deletions: number;
}

/** What the gate knows about a pull request, read once by `collect`. */
export interface Evidence {
	state: string;
	isDraft: boolean;
	labels: readonly string[];
	headSha: string;
	headRef: string;
	files: readonly ChangedFile[];
	/** The pull request's body, which holds the OCR review's block. */
	body: string;
	/** The `reviewed-sha` of each OCR review, oldest first. */
	reviewedShas: readonly string[];
	unresolvedThreads: number;
	/** Names of the required checks that failed. */
	failedChecks: readonly string[];
	/** The pull request's plan, read from its base branch; null when none was found. */
	plan: { planText: string; boardText?: string } | null;
}

export type Risk = "eligible" | "needs-owner";

export interface Verdict {
	verdict: Risk;
	reasons: string[];
	headSha: string;
	productionLines: number;
	productionFiles: number;
}

/** What to do with a verdict: nothing, say it, or turn on auto-merge (phase 3). */
export type GateAction = "none" | "report" | "automerge";

/** Whether a changed file is production code: under src/ or workers/, and not a test or a doc. */
export function isProduction(path: string): boolean {
	if (!path.startsWith("src/") && !path.startsWith("workers/")) {
		return false;
	}
	const file = path.split("/").at(-1) ?? "";
	return (
		!/(^|\/)__tests?(ing)?__\//u.test(path) && !file.includes(".test.") && !file.endsWith(".md")
	);
}

function isWranglerConfig(path: string): boolean {
	return /^wrangler[^/]*\.jsonc$/u.test(path);
}

/** Whether a path is a red line. */
export function isRedLine(path: string): boolean {
	return (
		isWranglerConfig(path) ||
		RED_LINES.some((line) => (line.endsWith("/") ? path.startsWith(line) : path === line))
	);
}

const OCR_BLOCK = /<!-- ocr_comment -->([\s\S]*?)<!-- \/ocr_comment -->/u;
const SHORT_SHA = /Last reviewed commit: `([0-9a-f]+)`/u;

/** The reasons an OCR review doesn't clear a pull request (B3). */
function reviewReasons(evidence: Evidence): string[] {
	const reasons: string[] = [];
	const reviewed = evidence.reviewedShas.at(-1);
	const block = OCR_BLOCK.exec(evidence.body)?.[1];
	const blockSha = block === undefined ? undefined : SHORT_SHA.exec(block)?.[1];
	if (reviewed === undefined) {
		reasons.push("no OCR review of this pull request");
	} else if (reviewed !== evidence.headSha) {
		reasons.push(
			`the latest OCR review covers ${reviewed.slice(0, 10)}, not the head ${evidence.headSha.slice(0, 10)}`,
		);
	}
	if (block === undefined) {
		reasons.push("the pull request body has no OCR review block");
		return reasons;
	}
	if (blockSha === undefined || !evidence.headSha.startsWith(blockSha)) {
		reasons.push("the OCR block in the body isn't for the head commit");
	}
	const score = /^### Confidence score[^\n]*?(\d)\/5\s*$/mu.exec(block)?.[1];
	if (score !== "5") {
		reasons.push(`the OCR confidence is ${score ?? "missing"}/5, not 5/5`);
	}
	if (!/^No open findings\.\s*$/mu.test(block)) {
		reasons.push("the OCR review has open findings");
	}
	return reasons;
}

/** The red-line paths a pull request changes, five at most, and a count of the rest. */
function redLineReasons(files: readonly ChangedFile[]): string[] {
	const touched = [
		...new Set(
			files.flatMap((file) =>
				[file.path, file.previousPath].filter(
					(path): path is string => path !== undefined && isRedLine(path),
				),
			),
		),
	];
	const reasons = touched.slice(0, 5).map((path) => `it changes ${path}, a red line`);
	if (touched.length > 5) {
		reasons.push(`it changes ${String(touched.length - 5)} more red-line paths`);
	}
	return reasons;
}

/** Production code's size (B2): its changed lines and files. */
function productionSize(files: readonly ChangedFile[]): { lines: number; files: number } {
	const production = files.filter((file) => isProduction(file.path));
	return {
		lines: production.reduce((sum, file) => sum + file.additions + file.deletions, 0),
		files: production.length,
	};
}

function sizeReasons(size: { lines: number; files: number }): string[] {
	const reasons: string[] = [];
	if (size.lines > MAX_PRODUCTION_LINES) {
		reasons.push(
			`it changes ${String(size.lines)} lines of production code, over ${String(MAX_PRODUCTION_LINES)}`,
		);
	}
	if (size.files > MAX_PRODUCTION_FILES) {
		reasons.push(
			`it changes ${String(size.files)} production files, over ${String(MAX_PRODUCTION_FILES)}`,
		);
	}
	return reasons;
}

/** The pull request's state (B3): threads, draft, needs-input, failed checks. */
function stateReasons(evidence: Evidence): string[] {
	const reasons: string[] = [];
	if (evidence.unresolvedThreads > 0) {
		reasons.push(`it has ${String(evidence.unresolvedThreads)} unresolved review thread(s)`);
	}
	if (evidence.isDraft) {
		reasons.push("it is a draft");
	}
	if (evidence.labels.includes("needs-input")) {
		reasons.push("it is labelled needs-input");
	}
	if (evidence.failedChecks.length > 0) {
		reasons.push(`required checks failed: ${evidence.failedChecks.join(", ")}`);
	}
	return reasons;
}

/** The plan's opt-in (B4). */
function planReasons(plan: Evidence["plan"]): string[] {
	if (plan === null) {
		return ["its plan wasn't found"];
	}
	return hasAutomerge(plan.planText, plan.boardText)
		? []
		: ['its plan doesn\'t carry "**Automerge:** low-risk"'];
}

/**
 * The gate's verdict on a pull request, or undefined when it gets none (B8: not a factory pull
 * request, or not open). Every unmet condition is a reason, so the shadow data shows all of them.
 */
export function gateVerdict(evidence: Evidence): Verdict | undefined {
	if (evidence.state !== "OPEN" || !evidence.labels.includes("factory")) {
		return undefined;
	}
	const size = productionSize(evidence.files);
	const reasons = [
		...redLineReasons(evidence.files),
		...sizeReasons(size),
		...reviewReasons(evidence),
		...stateReasons(evidence),
		...planReasons(evidence.plan),
	];
	return {
		verdict: reasons.length === 0 ? "eligible" : "needs-owner",
		reasons,
		headSha: evidence.headSha,
		productionLines: size.lines,
		productionFiles: size.files,
	};
}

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
	lines.push(
		"",
		gateMode(mode) === "shadow"
			? "Shadow mode: this is a report, nothing merges by itself."
			: "Auto-merge is off or not yet in use: the owner merges.",
	);
	return lines.join("\n");
}
