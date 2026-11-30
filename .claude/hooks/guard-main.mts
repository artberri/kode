import process from "node:process";

// PreToolUse hook for Bash: keeps Claude Code on the pull request flow (docs/decisions/0010).
// The maintainer's GitHub credentials can bypass the ruleset on main, and an agent runs with
// them, so this guard runs on the machine instead. It blocks a push to main, skipping or
// overriding the pre-push hook, an admin bypass, a merge by hand, and writes to the rules that
// protect main. It is a guardrail against mistakes, not a sandbox: it reads the command text.
// Exit code 2 blocks the command and shows stderr to Claude.

const MAIN_REF = /^\+?(?:refs\/heads\/)?main$/u;

/** Why the command is blocked, or null when it may run. */
export function blockReason(command: string): string | null {
	if (/\bKODE_ALLOW_PUSH_TO_MAIN=/u.test(command)) {
		return "KODE_ALLOW_PUSH_TO_MAIN is the maintainer's hotfix override; agents never set it.";
	}
	if (/\bGIT_CONFIG_\w*=/u.test(command) && /core\.hookspath/iu.test(command)) {
		return HOOKS_PATH_BLOCKED;
	}
	for (const segment of command.split(/&&|\|\||[;|\n]|\$\(|`/u)) {
		const reason = checkSegment(segment.trim());
		if (reason !== null) {
			return reason;
		}
	}
	return null;
}

/** Checks one simple command. */
function checkSegment(segment: string): string | null {
	const words = segment.split(/\s+/u).map((word) => word.replaceAll(/^['"]|['"]$/gu, ""));
	const program = words.findIndex((word) => !/^\w+=/u.test(word));
	const tool = words[program];
	const args = words.slice(program + 1);
	if (tool === "git") {
		return checkHooksPath(args) ?? checkGitPush(args);
	}
	if (tool === "gh") {
		return checkGh(args);
	}
	return null;
}

const HOOKS_PATH_BLOCKED =
	"core.hooksPath stays on .githooks, so the pre-push hook keeps guarding main.";

/**
 * Where `git`'s subcommand `name` is in its words, or -1. Only `git [global options] <name>`
 * counts: a message or path that says the name further on is not that subcommand.
 */
function subcommandIndex(args: readonly string[], name: string): number {
	const index = args.indexOf(name);
	const globalOptionsOnly = args
		.slice(0, Math.max(index, 0))
		.every(
			(arg, i) =>
				arg.startsWith("-") || ["-C", "-c", "--config-env"].includes(args[i - 1] ?? ""),
		);
	return index !== -1 && globalOptionsOnly ? index : -1;
}

function isHooksPathKey(word: string | undefined): boolean {
	return word?.toLowerCase() === "core.hookspath";
}

/** Blocks a write that points core.hooksPath away from .githooks; reading it is fine. */
function checkHooksPath(args: readonly string[]): string | null {
	const inlineOverride = args.some((arg, i) => {
		const previous = args[i - 1];
		// --config-env takes its value from an environment variable, so any use of the key is blocked.
		const fromEnv = previous === "--config-env" || arg.startsWith("--config-env=");
		let setting: string | undefined;
		if (previous === "-c" || previous === "--config-env") {
			setting = arg;
		} else if (arg.startsWith("--config-env=")) {
			setting = arg.slice("--config-env=".length);
		} else if (/^-c./u.test(arg)) {
			setting = arg.slice("-c".length);
		}
		if (setting === undefined) {
			return false;
		}
		const [key, value] = setting.split("=", 2);
		return isHooksPathKey(key) && (fromEnv || value !== ".githooks");
	});
	if (inlineOverride) {
		return HOOKS_PATH_BLOCKED;
	}
	const config = subcommandIndex(args, "config");
	if (config === -1) {
		return null;
	}
	const configArgs = args.slice(config + 1);
	const key = configArgs.findIndex((word) => isHooksPathKey(word));
	if (key === -1) {
		return null;
	}
	if (configArgs.some((arg) => ["--unset", "--unset-all", "unset"].includes(arg))) {
		return HOOKS_PATH_BLOCKED;
	}
	const value = configArgs[key + 1];
	if (
		configArgs.some((arg) => ["--get", "--get-all", "get"].includes(arg)) ||
		value === undefined
	) {
		return null;
	}
	return value === ".githooks" ? null : HOOKS_PATH_BLOCKED;
}

/** Checks a `git push`. */
function checkGitPush(args: readonly string[]): string | null {
	const push = subcommandIndex(args, "push");
	if (push === -1) {
		return null;
	}
	const pushArgs = args.slice(push + 1);
	if (pushArgs.includes("--no-verify")) {
		return "Push with the pre-push hook on: it is what keeps main behind pull requests.";
	}
	if (pushArgs.includes("--mirror") || pushArgs.includes("--all")) {
		return "Push one branch at a time: --all and --mirror would push main.";
	}
	const refspecs = pushArgs.filter((arg) => !arg.startsWith("-"));
	if (
		refspecs.some((spec) => MAIN_REF.test(spec) || MAIN_REF.test(spec.split(":").at(-1) ?? ""))
	) {
		return "main takes changes only through a pull request: push a branch and open one (the deliver skill).";
	}
	return null;
}

/** Checks the words after `gh`. */
function checkGh(args: readonly string[]): string | null {
	if (args.includes("--admin")) {
		return "--admin bypasses the rules on main; that call is the maintainer's.";
	}
	if (
		args[0] === "pr" &&
		args[1] === "merge" &&
		!args.includes("--auto") &&
		!args.includes("--disable-auto")
	) {
		return "The user merges pull requests. Only when they ask for auto-merge: gh pr merge --auto --squash.";
	}
	if (args[0] === "api" && args.some((arg) => /rulesets|\/protection\b/u.test(arg))) {
		const writes = args.some(
			(arg, i) =>
				["-f", "-F", "--field", "--raw-field", "--input"].includes(arg) ||
				((arg === "-X" || arg === "--method") && args[i + 1]?.toUpperCase() !== "GET") ||
				/^(?:-X|--method=)(?!GET$)./iu.test(arg),
		);
		if (writes) {
			return "The rules that protect main are the maintainer's to change.";
		}
	}
	return null;
}

/** The command of a PreToolUse event for Bash, or null when it has none. */
function commandOf(event: unknown): string | null {
	if (typeof event !== "object" || event === null || !("tool_input" in event)) {
		return null;
	}
	const toolInput = event.tool_input;
	if (typeof toolInput !== "object" || toolInput === null || !("command" in toolInput)) {
		return null;
	}
	return typeof toolInput.command === "string" ? toolInput.command : null;
}

async function main(): Promise<void> {
	let input = "";
	for await (const chunk of process.stdin) {
		input += String(chunk);
	}
	const command = commandOf(JSON.parse(input));
	const reason = command === null ? null : blockReason(command);
	if (reason !== null) {
		process.stderr.write(`Blocked by .claude/hooks/guard-main.mts: ${reason}\n`);
		process.exitCode = 2;
	}
}

if (import.meta.main) {
	await main();
}
