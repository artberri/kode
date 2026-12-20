import { dirname, join } from "node:path";

// Reads plans and boards written by create-plan, to decide which phase the factory runs next
// (docs/decisions/0014). Pure: the caller reads the files.

/** What the factory does next, printed as JSON by next-job.mts. */
export type Job =
	| { status: "ready"; plan: string; phase: number; title: string }
	| { status: "blocked"; plan: string; reason: string }
	| { status: "none"; reason: string };

/** One row of a plan's Open questions and risks table. */
export interface Question {
	number: string;
	/** The phases its Affects column names; empty for `—`. */
	phases: number[];
	status: string;
}

/** One numbered item of a board. */
export interface BoardItem {
	number: number;
	file: string;
	done: boolean;
	dependsOn: number[];
}

const MARKER = /^\*\*Autopilot:\*\*\s+on\s*$/mu;
const AUTOMERGE_MARKER = /^\*\*Automerge:\*\*\s+low-risk\s*$/mu;
const PLANS_DIR = ".agents/plans";
const PHASE = /^## Phase (\d+): (.+)$/gmu;
const DONE = "✅";
const BOARD_ITEM = /^(\d+)\.\s+\[([ x])\]\s+`([^`]+)`.*\(depends on: ([^)]*)\)/u;

/** Whether a plan or board is on autopilot: the marker sits above its first section. */
export function hasAutopilot(text: string): boolean {
	return markerAboveFirstSection(text, MARKER);
}

function archived(path: string): boolean {
	return path.startsWith(`${PLANS_DIR}/done/`);
}

function markerAboveFirstSection(text: string, marker: RegExp): boolean {
	const firstSection = text.search(/^## /mu);
	return marker.test(firstSection === -1 ? text : text.slice(0, firstSection));
}

/**
 * Whether a plan opts in to the merge gate (docs/decisions/0036): the `**Automerge:** low-risk`
 * marker sits above its first section, or above its board's, which covers its plans.
 */
export function hasAutomerge(text: string, boardText?: string): boolean {
	return (
		markerAboveFirstSection(text, AUTOMERGE_MARKER) ||
		(boardText !== undefined && markerAboveFirstSection(boardText, AUTOMERGE_MARKER))
	);
}

/** The plan name and phase a factory branch `<type>/<plan name>-phase-<n>` stands for. */
export function planOfBranch(branch: string): { name: string; phase: number } | undefined {
	const match = /^[^/]+\/(.+)-phase-(\d+)$/u.exec(branch);
	return match === null ? undefined : { name: match[1] ?? "", phase: Number(match[2]) };
}

/** A plan found by its name, with its board's text when it sits on one. */
export interface FoundPlan {
	path: string;
	planText: string;
	boardText?: string;
}

/**
 * Finds a plan by name among the files under the plans folder: the folder of a `plan.md`, or a board
 * plan's file name without its number, in the active folders or archived under `done/` (where the
 * folder's name starts with a date). `read` returns a file's text.
 */
export function findPlan(
	name: string,
	paths: readonly string[],
	read: (path: string) => string,
): FoundPlan | undefined {
	const matches = paths
		.filter((path) => {
			const parts = path.split("/");
			const file = parts.at(-1) ?? "";
			if (file === "plan.md") {
				const folder = parts.at(-2) ?? "";
				return (
					(archived(path) ? folder.replace(/^\d{4}-\d{2}-\d{2}-/u, "") : folder) === name
				);
			}
			return (
				file.endsWith(".plan.md") &&
				file.slice(0, -".plan.md".length).replace(/^\d+-/u, "") === name
			);
		})
		.toSorted((a, b) => Number(archived(a)) - Number(archived(b)));
	const path = matches[0];
	if (path === undefined) {
		return undefined;
	}
	const board = `${dirname(path)}/board.md`;
	return {
		path,
		planText: read(path),
		...(paths.includes(board) ? { boardText: read(board) } : {}),
	};
}

/** The rows of the Open questions and risks table. Cells are read from the row's end, so a pipe in the question text doesn't shift them. */
export function openQuestions(text: string): Question[] {
	const start = text.search(/^## Open questions and risks$/mu);
	if (start === -1) {
		return [];
	}
	const section = text.slice(start).split(/^## (?!Open questions)/mu)[0] ?? "";
	return section
		.split("\n")
		.filter((line) => line.startsWith("|"))
		.map((line) => line.split("|").map((cell) => cell.trim()))
		.filter((cells) => /^\d+$/u.test(cells[1] ?? ""))
		.map((cells) => ({
			number: cells[1] ?? "",
			phases: phaseNumbers(cells.at(-3) ?? ""),
			status: cells.at(-2) ?? "",
		}));
}

/** The phase numbers in an Affects cell: `Phase 2`, `Phases 2, 3` or a range, `Phases 2–7`. */
function phaseNumbers(affects: string): number[] {
	if (!/^Phases?\b/u.test(affects)) {
		return [];
	}
	return [...affects.matchAll(/(\d+)(?:\s*[–-]\s*(\d+))?/gu)].flatMap((match) => {
		const first = Number(match[1]);
		const last = match[2] === undefined ? first : Number(match[2]);
		return Array.from({ length: Math.max(last - first + 1, 1) }, (_, index) => first + index);
	});
}

/** The next job of one plan: its first phase without ✅, unless an Open question affects it. */
export function planJob(path: string, text: string): Job {
	const phases = [...text.matchAll(PHASE)].map((match) => {
		const title = (match[2] ?? "").trim();
		const done = title.endsWith(DONE);
		return {
			number: Number(match[1]),
			title: done ? title.slice(0, -DONE.length).trim() : title,
			done,
		};
	});
	if (phases.length === 0) {
		throw new Error(`${path} has no phases`);
	}
	const next = phases.find((phase) => !phase.done);
	if (next === undefined) {
		return { status: "none", reason: `${path}: every phase is done` };
	}
	const blocking = openQuestions(text).filter(
		(question) => question.status === "Open" && question.phases.includes(next.number),
	);
	if (blocking.length > 0) {
		const numbers = blocking.map((question) => `#${question.number}`).join(", ");
		return {
			status: "blocked",
			plan: path,
			reason: `${path}: phase ${String(next.number)} has open questions ${numbers}`,
		};
	}
	return { status: "ready", plan: path, phase: next.number, title: next.title };
}

/** The numbered items of a board. */
export function boardItems(text: string): BoardItem[] {
	return text.split("\n").flatMap((line) => {
		const match = BOARD_ITEM.exec(line);
		if (match === null) {
			return [];
		}
		return [
			{
				number: Number(match[1]),
				file: match[3] ?? "",
				done: match[2] === "x",
				dependsOn: [...(match[4] ?? "").matchAll(/#(\d+)/gu)].map((dep) => Number(dep[1])),
			},
		];
	});
}

/**
 * The next job of a board: the next phase of the first unticked plan whose dependencies are all
 * ticked. With its own marker, a board runs every plan; without one, that plan runs only if it has
 * a marker of its own, and otherwise the board waits for a session. `read` returns a plan's text
 * from its file name on the board.
 */
export function boardJob(path: string, text: string, read: (file: string) => string): Job {
	const items = boardItems(text);
	if (items.length === 0) {
		throw new Error(`${path} has no plans`);
	}
	const ticked = new Set(items.filter((item) => item.done).map((item) => item.number));
	const pending = items.filter((item) => !item.done);
	if (pending.length === 0) {
		return { status: "none", reason: `${path}: every plan is done` };
	}
	const boardMarked = hasAutopilot(text);
	const waiting: string[] = [];
	for (const item of pending) {
		const missing = item.dependsOn.filter((dependency) => !ticked.has(dependency));
		if (missing.length > 0) {
			waiting.push(
				`#${String(item.number)} waits for ${missing.map((dependency) => `#${String(dependency)}`).join(", ")}`,
			);
			continue;
		}
		const planPath = join(dirname(path), item.file);
		const planText = read(item.file);
		if (!boardMarked && !hasAutopilot(planText)) {
			return { status: "none", reason: `${planPath} is manual` };
		}
		const job = planJob(planPath, planText);
		if (job.status !== "none") {
			return job;
		}
		waiting.push(`#${String(item.number)} has every phase done but isn't ticked`);
	}
	return { status: "blocked", plan: path, reason: `${path}: ${waiting.join("; ")}` };
}
