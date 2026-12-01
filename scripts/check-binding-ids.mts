import process from "node:process";

import { unstable_readConfig } from "wrangler";

// Fails the deploy when the bindings in wrangler.jsonc don't point at the resources OpenTofu
// manages: an id copied wrong, or a binding missing, would deploy a Worker bound to nothing.
// Reads `tofu output -json` on stdin and wrangler.jsonc as Wrangler reads it; exit code 1 stops the
// deploy.

const NOT_OUTPUTS = "not the outputs from `tofu output -json`";

/** Each binding the app needs: where wrangler.jsonc lists it, its id field, and the output with it. */
const EXPECTED = [
	{ binding: "DB", list: "d1_databases", field: "database_id", output: "d1_database_id" },
	{ binding: "LINKS", list: "kv_namespaces", field: "id", output: "kv_namespace_id" },
	{ binding: "UPLOADS", list: "r2_buckets", field: "bucket_name", output: "r2_bucket_name" },
] as const;

/** Each binding whose id differs from the output, or that is missing, as one line naming it. */
export function bindingMismatches(outputs: unknown, config: unknown): string[] {
	const values = outputValues(outputs);
	return EXPECTED.flatMap(({ binding, list, field, output }) => {
		const expected = values.get(output);
		if (expected === undefined) {
			return [`${binding}: tofu output has no ${output}`];
		}
		const entry = bindingsIn(config, list).find(
			(candidate) => candidate["binding"] === binding,
		);
		if (entry === undefined) {
			return [`${binding}: missing from wrangler.jsonc`];
		}
		const actual = entry[field];
		return actual === expected
			? []
			: [
					`${binding}: wrangler.jsonc has ${JSON.stringify(actual)}, tofu output ${output} has ${JSON.stringify(expected)}`,
				];
	});
}

/** The value of each output; throws on input that isn't from `tofu output -json`. */
function outputValues(outputs: unknown): Map<string, unknown> {
	if (typeof outputs !== "object" || outputs === null || Array.isArray(outputs)) {
		throw new TypeError(NOT_OUTPUTS);
	}
	return new Map(
		Object.entries(outputs).map(([name, output]: [string, unknown]) => {
			if (typeof output !== "object" || output === null || !("value" in output)) {
				throw new TypeError(NOT_OUTPUTS);
			}
			return [name, output.value];
		}),
	);
}

/** The entries of one binding list in the config, or none when it isn't there. */
function bindingsIn(config: unknown, list: string): Record<string, unknown>[] {
	if (typeof config !== "object" || config === null) {
		return [];
	}
	const entries: unknown = Object.entries(config).find(([key]) => key === list)?.[1];
	if (!Array.isArray(entries)) {
		return [];
	}
	return entries.filter(
		(entry: unknown): entry is Record<string, unknown> =>
			typeof entry === "object" && entry !== null,
	);
}

async function main(): Promise<void> {
	let input = "";
	for await (const chunk of process.stdin) {
		input += String(chunk);
	}
	// Wrangler's Config type comes from a package it bundles, so the type checker can't see it.
	const config: unknown = unstable_readConfig(
		{ config: "wrangler.jsonc" },
		{ hideWarnings: true },
	);
	const mismatches = bindingMismatches(JSON.parse(input), config);
	if (mismatches.length > 0) {
		process.stderr.write(
			`The bindings in wrangler.jsonc don't match the infrastructure, so the deploy is stopped:\n${mismatches.map((line) => `  - ${line}\n`).join("")}`,
		);
		process.exitCode = 1;
	}
}

if (import.meta.main) {
	await main();
}
