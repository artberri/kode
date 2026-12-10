import { describe, expect, it } from "vitest";

import { bindingMismatches, CHECKED_CONFIGS } from "./check-binding-ids.mjs";

/** The outputs as `tofu output -json` prints them. */
function outputs(values: Record<string, string>): unknown {
	return Object.fromEntries(
		Object.entries(values).map(([name, value]) => [
			name,
			{ sensitive: false, type: "string", value },
		]),
	);
}

const TOFU = outputs({
	d1_database_id: "d1-id",
	kv_namespace_id: "kv-id",
	r2_bucket_name: "kode-uploads",
	turnstile_site_key: "0x-site-key",
});

/** The bindings as Wrangler reads them from wrangler.jsonc. */
const CONFIG = {
	d1_databases: [{ binding: "DB", database_name: "kode", database_id: "d1-id" }],
	kv_namespaces: [{ binding: "LINKS", id: "kv-id" }],
	r2_buckets: [{ binding: "UPLOADS", bucket_name: "kode-uploads", jurisdiction: "eu" }],
	vars: { APP_ORIGIN: "https://app.kode.eus", TURNSTILE_SITE_KEY: "0x-site-key" },
};

describe("bindingMismatches passes", () => {
	it("bindings whose ids match the outputs", () => {
		expect(bindingMismatches(TOFU, CONFIG)).toStrictEqual([]);
	});

	it("other bindings next to them", () => {
		expect(
			bindingMismatches(TOFU, {
				...CONFIG,
				kv_namespaces: [{ binding: "CACHE", id: "other-id" }, ...CONFIG.kv_namespaces],
			}),
		).toStrictEqual([]);
	});
});

describe("bindingMismatches for the jobs Worker", () => {
	const JOBS = CHECKED_CONFIGS.find((checked) => checked.file === "wrangler.jobs.jsonc");
	if (JOBS === undefined) {
		throw new Error("wrangler.jobs.jsonc is not checked");
	}
	const JOBS_CONFIG = { d1_databases: CONFIG.d1_databases, kv_namespaces: CONFIG.kv_namespaces };

	it("passes a config with only the database and the links' KV, when their ids match", () => {
		expect(bindingMismatches(TOFU, JOBS_CONFIG, JOBS)).toStrictEqual([]);
	});

	it("fails a database id that differs, naming the jobs config", () => {
		expect(
			bindingMismatches(
				TOFU,
				{
					...JOBS_CONFIG,
					d1_databases: [{ binding: "DB", database_name: "kode", database_id: "old-id" }],
				},
				JOBS,
			),
		).toStrictEqual([
			'DB: wrangler.jobs.jsonc has "old-id", tofu output d1_database_id has "d1-id"',
		]);
	});

	it("fails a config without the links' KV, which the reconciliation needs", () => {
		expect(bindingMismatches(TOFU, { d1_databases: CONFIG.d1_databases }, JOBS)).toStrictEqual([
			"LINKS: missing from wrangler.jobs.jsonc",
		]);
	});
});

describe("bindingMismatches for the redirect Worker", () => {
	const REDIRECT = CHECKED_CONFIGS.find((checked) => checked.file === "wrangler.redirect.jsonc");
	if (REDIRECT === undefined) {
		throw new Error("wrangler.redirect.jsonc is not checked");
	}

	it("passes a config with only the links' KV, when its id matches", () => {
		expect(
			bindingMismatches(TOFU, { kv_namespaces: CONFIG.kv_namespaces }, REDIRECT),
		).toStrictEqual([]);
	});

	it("fails a KV id that differs, naming the redirect config", () => {
		expect(
			bindingMismatches(
				TOFU,
				{ kv_namespaces: [{ binding: "LINKS", id: "old-id" }] },
				REDIRECT,
			),
		).toStrictEqual([
			'LINKS: wrangler.redirect.jsonc has "old-id", tofu output kv_namespace_id has "kv-id"',
		]);
	});
});

describe("bindingMismatches fails", () => {
	it("a binding with a different id, naming it and both ids", () => {
		expect(
			bindingMismatches(TOFU, {
				...CONFIG,
				d1_databases: [{ binding: "DB", database_name: "kode", database_id: "old-id" }],
			}),
		).toStrictEqual([
			'DB: wrangler.jsonc has "old-id", tofu output d1_database_id has "d1-id"',
		]);
	});

	it("a missing binding", () => {
		expect(bindingMismatches(TOFU, { ...CONFIG, r2_buckets: [] })).toStrictEqual([
			"UPLOADS: missing from wrangler.jsonc",
		]);
	});

	it("a config with no bindings at all", () => {
		expect(bindingMismatches(TOFU, {})).toStrictEqual([
			"DB: missing from wrangler.jsonc",
			"LINKS: missing from wrangler.jsonc",
			"UPLOADS: missing from wrangler.jsonc",
			"TURNSTILE_SITE_KEY: missing from wrangler.jsonc",
		]);
	});

	it("an output missing from tofu output", () => {
		expect(
			bindingMismatches(
				outputs({
					d1_database_id: "d1-id",
					r2_bucket_name: "kode-uploads",
					turnstile_site_key: "0x-site-key",
				}),
				CONFIG,
			),
		).toStrictEqual(["LINKS: tofu output has no kv_namespace_id"]);
	});

	it.each([null, "No outputs.", [], { d1_database_id: "d1-id" }])(
		"on input that isn't from `tofu output -json`: %j",
		(input) => {
			expect(() => bindingMismatches(input, CONFIG)).toThrow(/not the outputs/u);
		},
	);
});

describe("bindingMismatches also fails", () => {
	it("a var with a different value, naming it and both values", () => {
		expect(
			bindingMismatches(TOFU, {
				...CONFIG,
				vars: { ...CONFIG.vars, TURNSTILE_SITE_KEY: "" },
			}),
		).toStrictEqual([
			'TURNSTILE_SITE_KEY: wrangler.jsonc has "", tofu output turnstile_site_key has "0x-site-key"',
		]);
	});

	it("a missing var", () => {
		expect(
			bindingMismatches(TOFU, { ...CONFIG, vars: { APP_ORIGIN: "https://app.kode.eus" } }),
		).toStrictEqual(["TURNSTILE_SITE_KEY: missing from wrangler.jsonc"]);
	});
});
