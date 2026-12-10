import process from "node:process";

import { unstable_readConfig } from "wrangler";

// Fails the deploy when the bindings in a Worker's config don't point at the resources OpenTofu
// manages: an id copied wrong, or a binding missing, would deploy a Worker bound to nothing. The
// same goes for a var copied from an output, such as the Turnstile widget's site key.
// Reads `tofu output -json` on stdin and each config in CHECKED_CONFIGS as Wrangler reads it; exit
// code 1 stops the deploy.

const NOT_OUTPUTS = "not the outputs from `tofu output -json`";

/** A binding a Worker needs: where its config lists it, its id field, and the output with it. */
interface ExpectedBinding {
	readonly binding: string;
	readonly list: string;
	readonly field: string;
	readonly output: string;
}

const DB: ExpectedBinding = {
	binding: "DB",
	list: "d1_databases",
	field: "database_id",
	output: "d1_database_id",
};

/** A var a Worker needs, copied from an output. */
interface ExpectedVar {
	readonly name: string;
	readonly output: string;
}

/** A Worker's config and the bindings and vars it must have. */
export interface CheckedConfig {
	readonly file: string;
	readonly bindings: readonly ExpectedBinding[];
	readonly vars?: readonly ExpectedVar[];
}

const LINKS: ExpectedBinding = {
	binding: "LINKS",
	list: "kv_namespaces",
	field: "id",
	output: "kv_namespace_id",
};

const APP: CheckedConfig = {
	file: "wrangler.jsonc",
	bindings: [
		DB,
		LINKS,
		{ binding: "UPLOADS", list: "r2_buckets", field: "bucket_name", output: "r2_bucket_name" },
	],
	vars: [{ name: "TURNSTILE_SITE_KEY", output: "turnstile_site_key" }],
};

/** Every Worker that binds a resource OpenTofu manages: the app, the jobs and the redirect Workers. */
export const CHECKED_CONFIGS: readonly CheckedConfig[] = [
	APP,
	{ file: "wrangler.jobs.jsonc", bindings: [DB, LINKS] },
	{ file: "wrangler.redirect.jsonc", bindings: [LINKS] },
];

/**
 * Each binding or var of `checked` (the app's by default) whose id or value in `config` differs
 * from the output, or that is missing, as one line naming it.
 */
export function bindingMismatches(
	outputs: unknown,
	config: unknown,
	checked: CheckedConfig = APP,
): string[] {
	const values = outputValues(outputs);
	const { file } = checked;
	const bindings = checked.bindings.flatMap(({ binding, list, field, output }) => {
		const expected = values.get(output);
		if (expected === undefined) {
			return [`${binding}: tofu output has no ${output}`];
		}
		const entry = bindingsIn(config, list).find(
			(candidate) => candidate["binding"] === binding,
		);
		if (entry === undefined) {
			return [`${binding}: missing from ${file}`];
		}
		const actual = entry[field];
		return actual === expected
			? []
			: [
					`${binding}: ${file} has ${JSON.stringify(actual)}, tofu output ${output} has ${JSON.stringify(expected)}`,
				];
	});
	const vars = (checked.vars ?? []).flatMap(({ name, output }) => {
		const expected = values.get(output);
		if (expected === undefined) {
			return [`${name}: tofu output has no ${output}`];
		}
		const declared = varsIn(config);
		if (!Object.hasOwn(declared, name)) {
			return [`${name}: missing from ${file}`];
		}
		const actual = declared[name];
		return actual === expected
			? []
			: [
					`${name}: ${file} has ${JSON.stringify(actual)}, tofu output ${output} has ${JSON.stringify(expected)}`,
				];
	});
	return [...bindings, ...vars];
}

/** The vars in the config, or none when it has none. */
function varsIn(config: unknown): Record<string, unknown> {
	if (typeof config !== "object" || config === null || !("vars" in config)) {
		return {};
	}
	const { vars } = config;
	return typeof vars === "object" && vars !== null ? { ...vars } : {};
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
	const outputs: unknown = JSON.parse(input);
	const mismatches = CHECKED_CONFIGS.flatMap((checked) => {
		// Wrangler's Config type comes from a package it bundles, so the type checker can't see it.
		const config: unknown = unstable_readConfig(
			{ config: checked.file },
			{ hideWarnings: true },
		);
		return bindingMismatches(outputs, config, checked);
	});
	if (mismatches.length > 0) {
		process.stderr.write(
			`The bindings in the Wrangler configs don't match the infrastructure, so the deploy is stopped:\n${mismatches.map((line) => `  - ${line}\n`).join("")}`,
		);
		process.exitCode = 1;
	}
}

if (import.meta.main) {
	await main();
}
