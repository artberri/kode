import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";
import process from "node:process";

// Node runs this file directly, so it imports its sibling by its real extension.
import { boardItems, boardJob, hasAutopilot, planJob, type Job } from "./plans.mts";

// Decides which phase the factory runs next (docs/decisions/0014), so the choice is predictable.
// Usage: node scripts/factory/next-job.mts [<plan folder or file>]
// With a path, looks at that plan or board; without one, at every autopilot plan and board under
// .agents/plans/ (never done/), in folder order, and picks the first ready job. Prints one JSON
// object and exits 0; exits 1 only on a plan it can't read.

const PLANS_DIR = ".agents/plans";
const BOARD = "board.md";
const PLAN = "plan.md";

/** The next job under `plansDir`, or of the plan or board at `target`. */
export function nextJob(plansDir: string, target?: string): Job {
	if (target !== undefined) {
		return targetJob(plansDir, target);
	}
	const jobs = readdirSync(plansDir, { withFileTypes: true })
		.filter((entry) => entry.isDirectory() && entry.name !== "done")
		.map((entry) => entry.name)
		.toSorted()
		.flatMap((name) => folderJob(join(plansDir, name)) ?? []);
	const ready = jobs.find((job) => job.status === "ready");
	if (ready !== undefined) {
		return ready;
	}
	const blocked = jobs.find((job) => job.status === "blocked");
	if (blocked !== undefined) {
		return blocked;
	}
	if (jobs.length === 0) {
		return { status: "none", reason: "no plan under the plans folder is on autopilot" };
	}
	return {
		status: "none",
		reason: jobs.map((job) => (job.status === "none" ? job.reason : "")).join("; "),
	};
}

/** The job of a named plan folder, board or plan file. */
function targetJob(plansDir: string, target: string): Job {
	if (resolve(target).startsWith(resolve(plansDir, "done") + sep)) {
		return { status: "none", reason: `${target} is archived under done/` };
	}
	if (existsSync(target) && statSync(target).isDirectory()) {
		return folderJob(target) ?? { status: "none", reason: `${target} is not on autopilot` };
	}
	if (basename(target) === BOARD) {
		return (
			folderJob(dirname(target)) ?? {
				status: "none",
				reason: `${target} is not on autopilot`,
			}
		);
	}
	const text = read(target);
	const board = join(dirname(target), BOARD);
	const covered = existsSync(board) && hasAutopilot(read(board));
	if (!covered && !hasAutopilot(text)) {
		return { status: "none", reason: `${target} is not on autopilot` };
	}
	return planJob(target, text);
}

/**
 * The job of a plan folder, or undefined when it isn't on autopilot. A board is on autopilot when
 * it or any of its plans has the marker; boardJob decides which of its plans run.
 */
function folderJob(folder: string): Job | undefined {
	const board = join(folder, BOARD);
	if (existsSync(board)) {
		const text = read(board);
		const onAutopilot =
			hasAutopilot(text) ||
			boardItems(text).some((item) => {
				const plan = join(folder, item.file);
				return existsSync(plan) && hasAutopilot(read(plan));
			});
		return onAutopilot ? boardJob(board, text, (file) => read(join(folder, file))) : undefined;
	}
	const plan = join(folder, PLAN);
	const text = read(plan);
	return hasAutopilot(text) ? planJob(plan, text) : undefined;
}

function read(path: string): string {
	try {
		return readFileSync(path, "utf8");
	} catch (error) {
		throw new Error(`Can't read ${path}`, { cause: error });
	}
}

if (import.meta.main) {
	try {
		process.stdout.write(`${JSON.stringify(nextJob(PLANS_DIR, process.argv[2]))}\n`);
	} catch (error) {
		process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
		process.exitCode = 1;
	}
}
