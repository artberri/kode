import process from "node:process";

// Fails the deploy before `tofu apply` when the saved plan would delete or replace a resource.
// prevent_destroy guards only a resource whose block is still in the code: remove the block and the
// plan deletes it without a word. A deliberate delete relaxes this check in its own pull request.
// Reads `tofu show -json <plan>` on stdin; exit code 1 blocks the apply.

const NOT_A_PLAN = "not a plan from `tofu show -json`";

/** Each resource change that deletes, as "<address> (<actions>)"; throws on input that isn't a plan. */
export function destructiveChanges(plan: unknown): string[] {
	if (typeof plan !== "object" || plan === null || Array.isArray(plan)) {
		throw new TypeError(NOT_A_PLAN);
	}
	if (!("resource_changes" in plan)) {
		return [];
	}
	const changes = plan.resource_changes;
	if (!Array.isArray(changes)) {
		throw new TypeError(NOT_A_PLAN);
	}
	return changes.flatMap((change: unknown) => {
		const { address, actions } = parseChange(change);
		return actions.includes("delete") ? [`${address} (${actions.join(", ")})`] : [];
	});
}

function parseChange(change: unknown): { address: string; actions: string[] } {
	if (
		typeof change === "object" &&
		change !== null &&
		"address" in change &&
		typeof change.address === "string" &&
		"change" in change &&
		typeof change.change === "object" &&
		change.change !== null &&
		"actions" in change.change &&
		Array.isArray(change.change.actions) &&
		change.change.actions.every((action: unknown) => typeof action === "string")
	) {
		return { address: change.address, actions: change.change.actions };
	}
	throw new TypeError(NOT_A_PLAN);
}

async function main(): Promise<void> {
	let input = "";
	for await (const chunk of process.stdin) {
		input += String(chunk);
	}
	const destructive = destructiveChanges(JSON.parse(input));
	if (destructive.length > 0) {
		process.stderr.write(
			`The plan deletes or replaces resources, so the apply is stopped:\n${destructive.map((line) => `  - ${line}\n`).join("")}`,
		);
		process.exitCode = 1;
	}
}

if (import.meta.main) {
	await main();
}
