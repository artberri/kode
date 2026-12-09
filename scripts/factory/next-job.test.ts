import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { nextJob } from "./next-job.mjs";

const FIXTURES = fileURLToPath(new URL("fixtures", import.meta.url));
const PLANS = join(FIXTURES, "plans");

describe("nextJob with no path", () => {
	it("picks the first ready job among the autopilot plans, skipping done/ and manual plans", () => {
		expect(nextJob(PLANS)).toStrictEqual({
			status: "ready",
			plan: join(PLANS, "c-auto", "plan.md"),
			phase: 2,
			title: "Raise the walls",
		});
	});

	it("is none when no plan is on autopilot", () => {
		expect(nextJob(join(FIXTURES, "manual-plans"))).toStrictEqual({
			status: "none",
			reason: "no plan under the plans folder is on autopilot",
		});
	});
});

describe("nextJob with a path", () => {
	it("is none for a plan without the marker, even named explicitly", () => {
		const path = join(PLANS, "a-manual");
		expect(nextJob(PLANS, path)).toStrictEqual({
			status: "none",
			reason: `${path} is not on autopilot`,
		});
	});

	it("is blocked by an Open question on the next phase", () => {
		expect(nextJob(PLANS, join(PLANS, "b-blocked"))).toStrictEqual({
			status: "blocked",
			plan: join(PLANS, "b-blocked", "plan.md"),
			reason: `${join(PLANS, "b-blocked", "plan.md")}: phase 1 has open questions #1`,
		});
	});
});

describe("nextJob with a board", () => {
	it("covers a board's plans with the board's marker", () => {
		expect(nextJob(PLANS, join(FIXTURES, "board", "02-walls.plan.md"))).toStrictEqual({
			status: "ready",
			plan: join(FIXTURES, "board", "02-walls.plan.md"),
			phase: 1,
			title: "Raise the walls",
		});
	});

	it("reads a board folder", () => {
		expect(nextJob(PLANS, join(FIXTURES, "board"))).toStrictEqual({
			status: "ready",
			plan: join(FIXTURES, "board", "02-walls.plan.md"),
			phase: 1,
			title: "Raise the walls",
		});
	});
});

describe("nextJob with a path it skips or can't read", () => {
	it("never reads a plan under done/", () => {
		const path = join(PLANS, "done", "2026-11-01-archived");
		expect(nextJob(PLANS, path)).toStrictEqual({
			status: "none",
			reason: `${path} is archived under done/`,
		});
	});

	it("is none for a copy of the foundations board, which has no marker", () => {
		const path = join(FIXTURES, "foundations");
		expect(nextJob(PLANS, path)).toStrictEqual({
			status: "none",
			reason: `${path} is not on autopilot`,
		});
	});

	it("throws on a path with no plan", () => {
		expect(() => nextJob(PLANS, join(FIXTURES, "missing"))).toThrow("missing");
	});
});

describe("the next-job CLI", () => {
	const SCRIPT = fileURLToPath(new URL("next-job.mts", import.meta.url));

	it("prints the job as one JSON object and exits 0", () => {
		const result = spawnSync("node", [SCRIPT, join(PLANS, "c-auto")], { encoding: "utf8" });
		expect(result.status).toBe(0);
		expect(JSON.parse(result.stdout)).toStrictEqual({
			status: "ready",
			plan: join(PLANS, "c-auto", "plan.md"),
			phase: 2,
			title: "Raise the walls",
		});
	});

	it("exits 1 on a plan it can't read, saying which", () => {
		const result = spawnSync("node", [SCRIPT, join(FIXTURES, "missing")], { encoding: "utf8" });
		expect(result.status).toBe(1);
		expect(result.stderr).toContain(`Can't read ${join(FIXTURES, "missing")}`);
	});
});

describe("nextJob with boards that mark their own plans", () => {
	const BOARDS = join(FIXTURES, "boards");

	it("runs a marked plan of an unmarked board, skipping a board with no marker at all", () => {
		expect(nextJob(BOARDS)).toStrictEqual({
			status: "ready",
			plan: join(BOARDS, "b-mixed", "02-walls.plan.md"),
			phase: 1,
			title: "Raise the walls",
		});
	});

	it("is none for a board folder where neither the board nor a plan has a marker", () => {
		const path = join(BOARDS, "a-unmarked");
		expect(nextJob(BOARDS, path)).toStrictEqual({
			status: "none",
			reason: `${path} is not on autopilot`,
		});
	});

	it("runs a marked plan of an unmarked board named as the target", () => {
		const path = join(BOARDS, "b-mixed", "04-garden.plan.md");
		expect(nextJob(BOARDS, path)).toStrictEqual({
			status: "ready",
			plan: path,
			phase: 1,
			title: "Dig the garden",
		});
	});

	it("is none for an unmarked plan of an unmarked board named as the target", () => {
		const path = join(BOARDS, "b-mixed", "03-roof.plan.md");
		expect(nextJob(BOARDS, path)).toStrictEqual({
			status: "none",
			reason: `${path} is not on autopilot`,
		});
	});
});
