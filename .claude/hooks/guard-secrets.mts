import process from "node:process";

// PreToolUse hook: keeps Claude Code out of the files that hold secrets, the dotenv files
// (`.env`, `.env.*`) and Wrangler's `.dev.vars*`, wherever they are, such as `infra/.env`.
// Their `.example` templates are fine. Reading one, even to see which keys are set, loads its
// values into the session; the user fills these files in. It blocks any file tool, search or shell
// command that names such a file: a guardrail against mistakes, not a sandbox, since it reads
// the tool input's text. Exit code 2 blocks the call and shows stderr to Claude.

/** A dotenv or .dev.vars file name, other than an .example template. */
const SECRET_FILE = /^(?:\.env|\.dev\.vars)(?:\.(?![\w.-]*\.?example$)[\w.-]+)?$/u;

/** Splits text into the words that could be paths. */
const SEPARATORS = /[\s'"`=:;|&<>(){},]+/u;

/** Whether a path, or a glob, names a secret file. */
function namesSecretFile(word: string): boolean {
	const name = word.split("/").at(-1) ?? "";
	if (SECRET_FILE.test(name)) {
		return true;
	}
	// A glob such as `.env*` or `**/.env` matches the files themselves.
	return (
		/[*?[]/u.test(name) && /^\.(?:env|dev\.vars)\b/u.test(name) && !name.endsWith(".example")
	);
}

/** Why the call is blocked, or null when it may run. */
export function blockReason(event: unknown): string | null {
	if (typeof event !== "object" || event === null || !("tool_input" in event)) {
		return null;
	}
	const toolInput = event.tool_input;
	if (typeof toolInput !== "object" || toolInput === null) {
		return null;
	}
	for (const value of Object.values(toolInput)) {
		if (typeof value !== "string") {
			continue;
		}
		const word = value.split(SEPARATORS).find((part) => namesSecretFile(part));
		if (word !== undefined) {
			return `${word} holds secrets: agents never read, copy or edit it, not even to see which keys are set. Ask the user to fill it in or to check it. If you only meant to name it in text, rephrase.`;
		}
	}
	return null;
}

async function main(): Promise<void> {
	let input = "";
	for await (const chunk of process.stdin) {
		input += String(chunk);
	}
	const reason = blockReason(JSON.parse(input));
	if (reason !== null) {
		process.stderr.write(`Blocked by .claude/hooks/guard-secrets.mts: ${reason}\n`);
		process.exitCode = 2;
	}
}

if (import.meta.main) {
	await main();
}
