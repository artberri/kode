import { describe, expect, it } from "vitest";

import { readPlan, type Gh } from "./merge-gate-github.mjs";

const UNMARKED = "# Plan: Shed\n\n## Phase 1: Lay the floor\n";
const MARKED = "# Plan: Shed\n\n**Automerge:** low-risk\n\n## Phase 1: Lay the floor\n";

/** A GitHub where main has the plan without the marker and the pull request's head adds it. */
function github(main: Record<string, string>, head: Record<string, string>): Gh {
	const refs: Record<string, Record<string, string>> = { main, "feat%2Fshed-phase-1": head };
	return (args) => {
		const endpoint = args[1] ?? "";
		const tree = /git\/trees\/([^?]+)\?/u.exec(endpoint);
		if (tree !== null) {
			const files = refs[tree[1] ?? ""] ?? {};
			return JSON.stringify({
				tree: Object.keys(files).map((path) => ({ path, type: "blob" })),
			});
		}
		const content = /contents\/(.+)\?ref=(.+)$/u.exec(endpoint);
		return refs[content?.[2] ?? ""]?.[content?.[1] ?? ""] ?? "";
	};
}

describe("readPlan", () => {
	it("reads the plan from the base branch, so a marker the pull request adds doesn't count", () => {
		const run = github(
			{ ".agents/plans/shed/plan.md": UNMARKED },
			{ ".agents/plans/shed/plan.md": MARKED },
		);
		expect(readPlan("feat/shed-phase-1", "main", "owner/repo", run)).toStrictEqual({
			planText: UNMARKED,
		});
	});

	it("finds the plan the last phase archives, at its active path on the base branch", () => {
		const run = github(
			{ ".agents/plans/shed/plan.md": MARKED },
			{ ".agents/plans/done/2026-12-20-shed/plan.md": MARKED },
		);
		expect(readPlan("feat/shed-phase-1", "main", "owner/repo", run)).toStrictEqual({
			planText: MARKED,
		});
	});

	it("is null for a branch that isn't a phase's", () => {
		expect(readPlan("fix/typo", "main", "owner/repo", github({}, {}))).toBeNull();
	});
});
