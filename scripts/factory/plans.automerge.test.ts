import { describe, expect, it } from "vitest";

import { findPlan, hasAutomerge, planOfBranch } from "./plans.mjs";

describe("hasAutomerge", () => {
	const marked = "# Plan: Shed\n\n**Automerge:** low-risk\n\n## Phase 1: Lay the floor\n";

	it("finds the marker above the first section", () => {
		expect(hasAutomerge(marked)).toBe(true);
	});

	it("ignores the marker below the first section, where it can only be quoted text", () => {
		expect(hasAutomerge("# Plan\n\n## Phase 1: A\n\n**Automerge:** low-risk\n")).toBe(false);
	});

	it("is false without it, and for another value", () => {
		expect(hasAutomerge("# Plan: Shed\n\n**Autopilot:** on\n\n## Phase 1: A\n")).toBe(false);
		expect(hasAutomerge("# Plan\n\n**Automerge:** any\n\n## Phase 1: A\n")).toBe(false);
	});

	it("takes a board's marker as covering its plans", () => {
		const board = "# Board\n\n**Automerge:** low-risk\n\n## Plans\n";
		expect(hasAutomerge("# Plan: Shed\n\n## Phase 1: A\n", board)).toBe(true);
	});
});

describe("planOfBranch", () => {
	it("reads the plan name and phase from a factory branch", () => {
		expect(planOfBranch("feat/factory-merge-gate-phase-1")).toStrictEqual({
			name: "factory-merge-gate",
			phase: 1,
		});
	});

	it("is undefined for a branch that isn't a phase's", () => {
		expect(planOfBranch("feat/something")).toBeUndefined();
		expect(planOfBranch("main")).toBeUndefined();
	});
});

describe("findPlan", () => {
	const files: Record<string, string> = {
		".agents/plans/shed/plan.md": "single",
		".agents/plans/dynamic/board.md": "board",
		".agents/plans/dynamic/03-saved-designs.plan.md": "board plan",
		".agents/plans/done/2026-11-01-garden/plan.md": "archived single",
		".agents/plans/done/2026-11-02-fence/board.md": "archived board",
		".agents/plans/done/2026-11-02-fence/01-posts.plan.md": "archived board plan",
	};
	const paths = Object.keys(files);
	const read = (path: string): string => files[path] ?? "";

	it("finds a single plan by its folder", () => {
		expect(findPlan("shed", paths, read)).toStrictEqual({
			path: ".agents/plans/shed/plan.md",
			planText: "single",
		});
	});

	it("finds a board plan by its file name without its number, with its board", () => {
		expect(findPlan("saved-designs", paths, read)).toStrictEqual({
			path: ".agents/plans/dynamic/03-saved-designs.plan.md",
			planText: "board plan",
			boardText: "board",
		});
	});

	it("still finds a plan archived under done/, without the date of its folder", () => {
		expect(findPlan("garden", paths, read)?.planText).toBe("archived single");
		expect(findPlan("posts", paths, read)).toStrictEqual({
			path: ".agents/plans/done/2026-11-02-fence/01-posts.plan.md",
			planText: "archived board plan",
			boardText: "archived board",
		});
	});

	it("is undefined for a name no plan has", () => {
		expect(findPlan("roof", paths, read)).toBeUndefined();
	});
});
