import { describe, expect, it } from "vitest";

import { HEAD, ocrBody, reasonsOf, verdictOf } from "./__testing__/gate-evidence.js";

describe("review evidence (B3)", () => {
	it("needs the owner without an OCR review", () => {
		expect(reasonsOf({ reviewedShas: [], body: "No block here." })).toStrictEqual([
			"no OCR review of this pull request",
			"the pull request body has no OCR review block",
		]);
	});

	it("needs the owner when the latest review covers an older head", () => {
		const old = "b".repeat(40);
		const reasons = reasonsOf({
			reviewedShas: [HEAD, old],
			body: ocrBody({ sha: old.slice(0, 10) }),
		});
		expect(reasons).toStrictEqual([
			`the latest OCR review covers bbbbbbbbbb, not the head ${HEAD.slice(0, 10)}`,
			"the OCR block in the body isn't for the head commit",
		]);
	});

	it("needs the owner when the body's block is for another commit than the review", () => {
		expect(reasonsOf({ body: ocrBody({ sha: "bbbbbbbbbb" }) })).toStrictEqual([
			"the OCR block in the body isn't for the head commit",
		]);
	});

	it("needs a confidence of 5", () => {
		expect(reasonsOf({ body: ocrBody({ score: 4 }) })).toStrictEqual([
			"the OCR confidence is 4/5, not 5/5",
		]);
	});

	it("needs no open findings", () => {
		const body = ocrBody({ findings: "1 open finding: a race in the handler." });
		expect(reasonsOf({ body })).toStrictEqual(["the OCR review has open findings"]);
	});
});

describe("the pull request's state (B3)", () => {
	it("lists unresolved threads, a draft, needs-input and failed checks", () => {
		const reasons = reasonsOf({
			unresolvedThreads: 2,
			isDraft: true,
			labels: ["factory", "needs-input"],
			failedChecks: ["QA", "Commit messages"],
		});
		expect(reasons).toStrictEqual([
			"it has 2 unresolved review thread(s)",
			"it is a draft",
			"it is labelled needs-input",
			"required checks failed: QA, Commit messages",
		]);
	});
});

describe("the plan's opt-in (B4)", () => {
	it("needs the owner when the plan has no Automerge marker, and still lists the other reasons", () => {
		const plan = { planText: "# Plan\n\n## Phase 1: A\n" };
		expect(reasonsOf({ plan, unresolvedThreads: 1 })).toStrictEqual([
			"it has 1 unresolved review thread(s)",
			'its plan doesn\'t carry "**Automerge:** low-risk"',
		]);
	});

	it("takes the board's marker for its plans", () => {
		const plan = {
			planText: "# Plan\n\n## Phase 1: A\n",
			boardText: "# Board\n\n**Automerge:** low-risk\n\n## Plans\n",
		};
		expect(verdictOf({ plan }).verdict).toBe("eligible");
	});

	it("needs the owner when the plan wasn't found", () => {
		expect(reasonsOf({ plan: null })).toStrictEqual(["its plan wasn't found"]);
	});
});
