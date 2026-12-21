import { execFileSync, spawnSync } from "node:child_process";

// Node runs this file directly, so it imports its siblings by their real extension.
import type { ChangedFile, Evidence } from "./merge-gate-rules.mts";
import { findPlan, planOfBranch } from "./plans.mts";

// Reads a pull request into the gate's `Evidence` with gh (docs/decisions/0036). Everything gh
// returns is checked as it is read, so a changed shape fails loudly instead of passing a rule.

type Record_ = Record<string, unknown>;

function isRecord(value: unknown): value is Record_ {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function bad(what: string): never {
	throw new Error(`gh returned an unexpected ${what}`);
}

function record(value: unknown, what: string): Record_ {
	return isRecord(value) ? value : bad(what);
}

function text(value: unknown, what: string): string {
	return typeof value === "string" ? value : bad(what);
}

function count(value: unknown, what: string): number {
	return typeof value === "number" ? value : bad(what);
}

function list(value: unknown, what: string): unknown[] {
	return Array.isArray(value) ? (value as unknown[]) : bad(what);
}

function gh(args: readonly string[]): string {
	return execFileSync("gh", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

function json(output: string): unknown {
	return JSON.parse(output) as unknown;
}

function jsonLines(output: string): unknown[] {
	return output
		.split("\n")
		.filter((line) => line.trim() !== "")
		.map((line) => json(line));
}

/** The repository's `owner/name`: the workflow's, or the checkout's. */
export function repository(): string {
	return (
		process.env["GITHUB_REPOSITORY"] ??
		gh(["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"]).trim()
	);
}

function changedFiles(number: string, repo: string): ChangedFile[] {
	const output = gh([
		"api",
		"--paginate",
		`repos/${repo}/pulls/${number}/files`,
		"--jq",
		".[] | {filename, previous_filename, additions, deletions}",
	]);
	return jsonLines(output).map((entry) => {
		const file = record(entry, "file");
		const changed: ChangedFile = {
			path: text(file["filename"], "file name"),
			additions: count(file["additions"], "file additions"),
			deletions: count(file["deletions"], "file deletions"),
		};
		const previous = file["previous_filename"];
		if (typeof previous === "string") {
			changed.previousPath = previous;
		}
		return changed;
	});
}

/** The `reviewed-sha` of each OCR review, oldest first. */
function reviewedShas(number: string, repo: string): string[] {
	const output = gh([
		"api",
		"--paginate",
		`repos/${repo}/pulls/${number}/reviews`,
		"--jq",
		".[] | {body}",
	]);
	return jsonLines(output).flatMap((entry) => {
		const body = record(entry, "review")["body"];
		const sha = /<!-- ocr-review reviewed-sha=([0-9a-f]+) -->/u.exec(
			typeof body === "string" ? body : "",
		)?.[1];
		return sha === undefined ? [] : [sha];
	});
}

const THREADS_QUERY = `query($owner: String!, $name: String!, $number: Int!) {
	repository(owner: $owner, name: $name) { pullRequest(number: $number) {
		reviewThreads(first: 100) { pageInfo { hasNextPage } nodes { isResolved } }
	} }
}`;

function unresolvedThreads(number: string, repo: string): number {
	const [owner = "", name = ""] = repo.split("/");
	const output = gh([
		"api",
		"graphql",
		"-f",
		`query=${THREADS_QUERY}`,
		"-f",
		`owner=${owner}`,
		"-f",
		`name=${name}`,
		"-F",
		`number=${number}`,
	]);
	const data = record(record(json(output), "response")["data"], "data");
	const pullRequest = record(
		record(data["repository"], "repository")["pullRequest"],
		"pull request",
	);
	const threads = record(pullRequest["reviewThreads"], "threads");
	const open = list(threads["nodes"], "thread list").filter(
		(thread) => record(thread, "thread")["isResolved"] !== true,
	).length;
	// More threads than one page holds: count the unseen ones as open.
	return open + (record(threads["pageInfo"], "page info")["hasNextPage"] === true ? 1 : 0);
}

/** The required checks that failed; pending ones are left to auto-merge, which waits for them. */
function failedChecks(number: string, repo: string): string[] {
	// gh exits 1 for a failed check and 8 for a pending one, and still prints the JSON.
	const result = spawnSync(
		"gh",
		["pr", "checks", number, "--repo", repo, "--required", "--json", "name,bucket"],
		{ encoding: "utf8" },
	);
	if (result.stdout.trim() === "") {
		return [];
	}
	return list(json(result.stdout), "check list").flatMap((entry) => {
		const check = record(entry, "check");
		return check["bucket"] === "fail" || check["bucket"] === "cancel"
			? [text(check["name"], "check name")]
			: [];
	});
}

/** The pull request's diff, as `gh pr diff` prints it, for the judge. */
export function pullRequestDiff(number: string, repo: string): string {
	return gh(["pr", "diff", number, "--repo", repo]);
}

/** Runs gh and returns its output; a parameter so tests can stand in for GitHub. */
export type Gh = (args: readonly string[]) => string;

/**
 * The pull request's plan, read as data from the base branch, never from the pull request: a run
 * could otherwise opt its own pull request in by adding the marker to its plan. The phase's plan is on
 * the base branch when its run starts, at its active path, so the last phase, which moves it to
 * `done/` in the pull request, still finds it.
 */
export function readPlan(
	headRef: string,
	baseRef: string,
	repo: string,
	run: Gh = gh,
): Evidence["plan"] {
	const branch = planOfBranch(headRef);
	if (branch === undefined) {
		return null;
	}
	const ref = encodeURIComponent(baseRef);
	const tree = record(json(run(["api", `repos/${repo}/git/trees/${ref}?recursive=1`])), "tree");
	const paths = list(tree["tree"], "tree entries").flatMap((entry) => {
		const { path, type } = record(entry, "tree entry");
		return type === "blob" && typeof path === "string" && path.startsWith(".agents/plans/")
			? [path]
			: [];
	});
	const found = findPlan(branch.name, paths, (path) =>
		run([
			"api",
			`repos/${repo}/contents/${path}?ref=${ref}`,
			"-H",
			"Accept: application/vnd.github.raw+json",
		]),
	);
	if (found === undefined) {
		return null;
	}
	return found.boardText === undefined
		? { planText: found.planText }
		: { planText: found.planText, boardText: found.boardText };
}

/** Reads a pull request into `Evidence`. */
export function collect(number: string, repo: string): Evidence {
	const fields = "state,isDraft,labels,headRefOid,headRefName,baseRefName,body";
	const pr = record(
		json(gh(["pr", "view", number, "--repo", repo, "--json", fields])),
		"pull request",
	);
	const headSha = text(pr["headRefOid"], "head sha");
	const headRef = text(pr["headRefName"], "head branch");
	return {
		state: text(pr["state"], "state"),
		isDraft: pr["isDraft"] === true,
		labels: list(pr["labels"], "labels").map((label) =>
			text(record(label, "label")["name"], "label name"),
		),
		headSha,
		headRef,
		files: changedFiles(number, repo),
		body: text(pr["body"], "body"),
		reviewedShas: reviewedShas(number, repo),
		unresolvedThreads: unresolvedThreads(number, repo),
		failedChecks: failedChecks(number, repo),
		plan: readPlan(headRef, text(pr["baseRefName"], "base branch"), repo),
	};
}
