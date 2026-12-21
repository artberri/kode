import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import process from "node:process";

// Node runs this file directly, so it imports its siblings by their real extension.
import { collect, pullRequestDiff, repository } from "./merge-gate-github.mts";
import { combine, judgePrompt, needsJudge, phaseSection } from "./merge-gate-judge.mts";
import { gateAction, gateLabel, renderComment } from "./merge-gate-report.mts";
import { gateVerdict, type Evidence, type Verdict } from "./merge-gate-rules.mts";
import { planOfBranch } from "./plans.mts";

// The merge gate (docs/decisions/0036): after a factory run's OCR review and fixes, decides whether
// its pull request is low-risk enough to merge itself or needs the owner, and says why.
//
// Usage: node scripts/factory/merge-gate.mts <pull request number>
//   Reads the pull request with gh and prints one JSON object: the verdict (`Verdict`) with what to
//   do about it for the FACTORY_AUTOMERGE mode (`action`), its `label` and the `comment` to post;
//   or `{ "skipped": <reason> }` for a pull request that gets no verdict. When the rules find it
//   eligible, or would but for the plan's opt-in, the judge rates it too: the script writes the judge's prompt to JUDGE_PROMPT_FILE and the
//   verdict to GATE_STATE_FILE, and prints the verdict with `"judgeNeeded": true` instead.
// Usage: node scripts/factory/merge-gate.mts --judged <GATE_STATE_FILE>
//   Combines that verdict with the judge's answer, JSON in JUDGE_OUTPUT, and prints it as above.
// Exits 1 only when it can't read. publish-gate.sh posts the result. The rules are in
// merge-gate-rules.mts, the judge's in merge-gate-judge.mts, its prompt in judge-prompt.md.

const TEMPLATE = new URL("judge-prompt.md", import.meta.url);

function print(value: unknown): void {
	process.stdout.write(`${JSON.stringify(value)}\n`);
}

/** The final result: the verdict, what to do with it, its label and its comment. */
function result(verdict: Verdict): unknown {
	const mode = process.env["FACTORY_AUTOMERGE"];
	return {
		...verdict,
		action: gateAction(mode, verdict),
		label: gateLabel(verdict),
		comment: renderComment(verdict, mode),
	};
}

/** Sets up the judge for a verdict it rates, or gives the final result when it can't run. */
function askJudge(number: string, repo: string, evidence: Evidence, verdict: Verdict): unknown {
	const promptFile = process.env["JUDGE_PROMPT_FILE"];
	const stateFile = process.env["GATE_STATE_FILE"];
	if (promptFile === undefined || stateFile === undefined) {
		return result(combine(verdict, undefined, "the judge isn't set up where the gate ran"));
	}
	const branch = planOfBranch(evidence.headRef);
	const phase =
		evidence.plan === null || branch === undefined
			? undefined
			: phaseSection(evidence.plan.planText, branch.phase);
	let diff: string | undefined;
	try {
		diff = pullRequestDiff(number, repo);
	} catch {
		// GitHub refuses a diff over its own limits; the pull request then goes to the owner.
		diff = undefined;
	}
	const prompt = judgePrompt(readFileSync(TEMPLATE, "utf8"), {
		phase,
		diff,
		nonce: randomUUID(),
	});
	if ("skipped" in prompt) {
		return result(combine(verdict, undefined, prompt.skipped));
	}
	writeFileSync(promptFile, prompt.prompt);
	writeFileSync(stateFile, JSON.stringify(verdict));
	return { ...verdict, judgeNeeded: true };
}

/** Whether the state file holds a verdict, as the first step wrote it. */
function isVerdict(value: unknown): value is Verdict {
	if (typeof value !== "object" || value === null) {
		return false;
	}
	return (
		"verdict" in value &&
		(value.verdict === "eligible" || value.verdict === "needs-owner") &&
		"reasons" in value &&
		Array.isArray(value.reasons) &&
		"headSha" in value &&
		typeof value.headSha === "string"
	);
}

function main(args: readonly string[]): unknown {
	if (args[0] === "--judged" && args[1] !== undefined) {
		const verdict: unknown = JSON.parse(readFileSync(args[1], "utf8"));
		if (!isVerdict(verdict)) {
			throw new Error(`${args[1]} holds no verdict`);
		}
		return result(combine(verdict, process.env["JUDGE_OUTPUT"]));
	}
	const number = args[0];
	if (number === undefined || !/^\d+$/u.test(number)) {
		throw new Error(
			"Usage: node scripts/factory/merge-gate.mts <pull request number> | --judged <state file>",
		);
	}
	const repo = repository();
	const evidence = collect(number, repo);
	const verdict = gateVerdict(evidence);
	if (verdict === undefined) {
		return { skipped: "not an open factory pull request" };
	}
	return needsJudge(verdict) ? askJudge(number, repo, evidence, verdict) : result(verdict);
}

if (import.meta.main) {
	try {
		print(main(process.argv.slice(2)));
	} catch (error) {
		process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
		process.exitCode = 1;
	}
}
