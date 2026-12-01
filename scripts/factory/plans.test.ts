import { describe, expect, it } from "vitest";

import { boardItems, boardJob, hasAutopilot, openQuestions, planJob } from "./plans.mjs";

/** A plan with the given phases, each a title and whether it is done. */
function plan({
	autopilot = true,
	boardLine = false,
	questions = [],
	phases,
}: {
	autopilot?: boolean;
	boardLine?: boolean;
	questions?: readonly (readonly [affects: string, status: string])[];
	phases: readonly (readonly [title: string, done: boolean])[];
}): string {
	return [
		boardLine ? "<!-- Board: ./board.md -->\n" : "",
		"# Plan: Shed\n",
		autopilot ? "**Autopilot:** on\n" : "",
		"## Open questions and risks\n",
		"| #   | Question or risk | Source | Affects | Status |",
		"| --- | ---------------- | ------ | ------- | ------ |",
		...questions.map(
			([affects, status], index) =>
				`| ${String(index + 1)}   | A question with a \`| pipe\` | Planning | ${affects} | ${status} |`,
		),
		"",
		...phases.map(
			([title, done], index) =>
				`## Phase ${String(index + 1)}: ${title}${done ? " ✅" : ""}\n`,
		),
		"## Next step\n",
	].join("\n");
}

describe("hasAutopilot", () => {
	it("finds the marker under the title", () => {
		expect(hasAutopilot(plan({ phases: [["Lay the floor", false]] }))).toBe(true);
	});

	it("finds it after a board line", () => {
		expect(hasAutopilot(plan({ boardLine: true, phases: [["Lay the floor", false]] }))).toBe(
			true,
		);
	});

	it("is false without it", () => {
		expect(hasAutopilot(plan({ autopilot: false, phases: [["Lay the floor", false]] }))).toBe(
			false,
		);
	});

	it("ignores a marker further down, inside a phase", () => {
		expect(hasAutopilot("# Plan: Shed\n\n## Phase 1: Lay it\n\n**Autopilot:** on\n")).toBe(
			false,
		);
	});
});

describe("planJob", () => {
	it("is ready on the first phase without ✅, with its title", () => {
		expect(
			planJob(
				"shed/plan.md",
				plan({
					phases: [
						["Lay the floor", true],
						["Raise the walls", false],
						["Put on the roof", false],
					],
				}),
			),
		).toStrictEqual({
			status: "ready",
			plan: "shed/plan.md",
			phase: 2,
			title: "Raise the walls",
		});
	});

	it("is none when every phase is done", () => {
		expect(planJob("shed/plan.md", plan({ phases: [["Lay the floor", true]] }))).toStrictEqual({
			status: "none",
			reason: "shed/plan.md: every phase is done",
		});
	});

	it("throws on a plan with no phases", () => {
		expect(() => planJob("shed/plan.md", "# Plan: Shed\n")).toThrow("shed/plan.md");
	});
});

describe("planJob with open questions", () => {
	it.each(["Phase 2", "Phases 2, 3", "Phases 1, 2"])(
		"is blocked by an Open question whose Affects is %s",
		(affects) => {
			expect(
				planJob(
					"shed/plan.md",
					plan({
						questions: [[affects, "Open"]],
						phases: [
							["Lay the floor", true],
							["Raise the walls", false],
						],
					}),
				),
			).toStrictEqual({
				status: "blocked",
				plan: "shed/plan.md",
				reason: "shed/plan.md: phase 2 has open questions #1",
			});
		},
	);

	it.each([
		["—", "Open"],
		["Phase 3", "Open"],
		["Phase 2", "Resolved"],
		["Phase 2", "Deferred"],
	])("isn't blocked by a question on %s that is %s", (affects, status) => {
		expect(
			planJob(
				"shed/plan.md",
				plan({
					questions: [[affects, status]],
					phases: [
						["Lay the floor", true],
						["Raise the walls", false],
					],
				}),
			).status,
		).toBe("ready");
	});
});

describe("planJob with a range of phases", () => {
	it.each(["Phases 2–4", "Phases 2-4", "Phases 1, 2–4"])(
		"is blocked on a phase inside %s",
		(affects) => {
			expect(
				planJob(
					"shed/plan.md",
					plan({
						questions: [[affects, "Open"]],
						phases: [
							["Lay the floor", true],
							["Frame the walls", true],
							["Clad the walls", false],
						],
					}),
				),
			).toStrictEqual({
				status: "blocked",
				plan: "shed/plan.md",
				reason: "shed/plan.md: phase 3 has open questions #1",
			});
		},
	);
});

describe("openQuestions", () => {
	it("reads the Affects and Status columns even with a pipe in the question", () => {
		expect(
			openQuestions(
				plan({
					questions: [["Phases 2, 3", "Open"]],
					phases: [["Lay the floor", false]],
				}),
			),
		).toStrictEqual([{ number: "1", phases: [2, 3], status: "Open" }]);
	});
});

const BOARD = `# Board: Shed

**Autopilot:** on

## Plans

1. [x] \`01-floor.plan.md\` — the floor, with a reference (#9) (depends on: —) | feat/floor-phase-1
2. [ ] \`02-walls.plan.md\` — the walls (#10) (depends on: #1)
3. [ ] \`03-roof.plan.md\` — the roof (depends on: #1, #2)
4. [ ] \`04-garden.plan.md\` — the garden (depends on: —)
`;

describe("boardItems", () => {
	it("parses issue references, dependencies and a ticked item's branch", () => {
		expect(boardItems(BOARD)).toStrictEqual([
			{ number: 1, file: "01-floor.plan.md", done: true, dependsOn: [] },
			{ number: 2, file: "02-walls.plan.md", done: false, dependsOn: [1] },
			{ number: 3, file: "03-roof.plan.md", done: false, dependsOn: [1, 2] },
			{ number: 4, file: "04-garden.plan.md", done: false, dependsOn: [] },
		]);
	});
});

const plans: Record<string, string> = {
	"01-floor.plan.md": plan({ autopilot: false, boardLine: true, phases: [["Lay it", true]] }),
	"02-walls.plan.md": plan({
		autopilot: false,
		boardLine: true,
		phases: [
			["Frame the walls", true],
			["Clad the walls", false],
		],
	}),
	"03-roof.plan.md": plan({ autopilot: false, boardLine: true, phases: [["Roof it", false]] }),
	"04-garden.plan.md": plan({ autopilot: false, boardLine: true, phases: [["Dig it", false]] }),
};
function read(file: string): string {
	const text = plans[file];
	if (text === undefined) {
		throw new Error(`no fixture ${file}`);
	}
	return text;
}

describe("boardJob", () => {
	it("is ready on the next phase of the first unticked plan whose dependencies are ticked", () => {
		expect(boardJob("shed/board.md", BOARD, read)).toStrictEqual({
			status: "ready",
			plan: "shed/02-walls.plan.md",
			phase: 2,
			title: "Clad the walls",
		});
	});

	it("moves on to the next plan whose dependencies are ticked when a plan is done", () => {
		const board = BOARD.replace("2. [ ]", "2. [x]");
		expect(boardJob("shed/board.md", board, read)).toStrictEqual({
			status: "ready",
			plan: "shed/03-roof.plan.md",
			phase: 1,
			title: "Roof it",
		});
	});

	it("skips a plan whose dependencies aren't ticked", () => {
		const board = BOARD.replace("1. [x]", "1. [ ]");
		expect(boardJob("shed/board.md", board, read)).toStrictEqual({
			status: "ready",
			plan: "shed/04-garden.plan.md",
			phase: 1,
			title: "Dig it",
		});
	});

	it("is blocked when every plan left waits for one not done", () => {
		const board =
			"## Plans\n\n1. [ ] `01-a.plan.md` — a (depends on: #2)\n2. [ ] `02-b.plan.md` — b (depends on: #1)\n";
		expect(boardJob("shed/board.md", board, read)).toStrictEqual({
			status: "blocked",
			plan: "shed/board.md",
			reason: "shed/board.md: #1 waits for #2; #2 waits for #1",
		});
	});

	it("is none when every plan is ticked", () => {
		const board = BOARD.replaceAll("[ ]", "[x]");
		expect(boardJob("shed/board.md", board, read)).toStrictEqual({
			status: "none",
			reason: "shed/board.md: every plan is done",
		});
	});
});
