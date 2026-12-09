import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { boardJob } from "./plans.mjs";

// boardJob on a board that mixes plans with and without their own autopilot marker
// (fixtures/boards/b-mixed: a ticked plan, a marked ready plan, an unmarked plan after it and a
// marked plan waiting on that one).

const MIXED = fileURLToPath(new URL("fixtures/boards/b-mixed", import.meta.url));
const MIXED_BOARD = readFileSync(join(MIXED, "board.md"), "utf8");
function readMixed(file: string): string {
	return readFileSync(join(MIXED, file), "utf8");
}

const TICK_2 = (board: string) => board.replace("2. [ ]", "2. [x]");
describe("boardJob on a board without a marker", () => {
	it.each([
		[
			"runs the next ready plan when it has its own marker",
			(board: string) => board,
			{ status: "ready", plan: "shed/02-walls.plan.md", phase: 1, title: "Raise the walls" },
		],
		[
			"waits for a session when the next ready plan has no marker, skipping no plan",
			TICK_2,
			{ status: "none", reason: "shed/03-roof.plan.md is manual" },
		],
		[
			"yields nothing for a plan waiting on a dependency, marked or not",
			(board: string) => TICK_2(board).replace("(depends on: #2)", "(depends on: #4)"),
			{
				status: "blocked",
				plan: "shed/board.md",
				reason: "shed/board.md: #3 waits for #4; #4 waits for #3",
			},
		],
		[
			"runs every plan once the board has its own marker",
			(board: string) => TICK_2(board).replace("## Plans", "**Autopilot:** on\n\n## Plans"),
			{ status: "ready", plan: "shed/03-roof.plan.md", phase: 1, title: "Put on the roof" },
		],
	])("%s", (_name, change, job) => {
		expect(boardJob("shed/board.md", change(MIXED_BOARD), readMixed)).toStrictEqual(job);
	});
});
