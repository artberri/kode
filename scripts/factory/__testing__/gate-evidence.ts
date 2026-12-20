import type { ChangedFile, Evidence, Verdict } from "../merge-gate-rules.mjs";
import { gateVerdict } from "../merge-gate-rules.mjs";

// Evidence for the merge gate's tests: a pull request that passes every rule, changed one fact at a time.

export const HEAD = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
export const PLAN = "# Plan: Shed\n\n**Automerge:** low-risk\n\n## Phase 1: Lay the floor\n";

/** A pull request body holding an OCR review's block. */
export function ocrBody({
	score = 5,
	findings = "No open findings.",
	sha = HEAD.slice(0, 10),
}: { score?: number; findings?: string; sha?: string } = {}): string {
	return [
		"Lay the floor.",
		"<!-- ocr_comment -->",
		"## 🤖 OCR review",
		`### Confidence score: ${String(score)}/5`,
		"Looks safe.",
		findings,
		`<sub>Last reviewed commit: \`${sha}\` · [latest review](https://example.test)</sub>`,
		"<!-- /ocr_comment -->",
	].join("\n\n");
}

export function file(path: string, lines = 10): ChangedFile {
	return { path, additions: lines, deletions: 0 };
}

export function evidence(change: Partial<Evidence> = {}): Evidence {
	return {
		state: "OPEN",
		isDraft: false,
		labels: ["factory"],
		headSha: HEAD,
		headRef: "feat/shed-phase-1",
		files: [
			file("src/shed/domain/floor.ts"),
			file("src/shed/domain/__tests__/floor.test.ts", 50),
		],
		body: ocrBody(),
		reviewedShas: [HEAD],
		unresolvedThreads: 0,
		failedChecks: [],
		plan: { planText: PLAN },
		...change,
	};
}

/** The verdict on a pull request that has one. */
export function verdictOf(change: Partial<Evidence> = {}): Verdict {
	const verdict = gateVerdict(evidence(change));
	if (verdict === undefined) {
		throw new Error("The pull request got no verdict");
	}
	return verdict;
}

export function reasonsOf(change: Partial<Evidence>): string[] {
	return verdictOf(change).reasons;
}
