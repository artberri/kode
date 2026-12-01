import { describe, expect, it } from "vitest";

import { destructiveChanges } from "./check-tofu-plan.mjs";

/** A plan as `tofu show -json` prints it, with one resource change per address and action list. */
function plan(changes: Record<string, string[]>): unknown {
	return {
		format_version: "1.2",
		resource_changes: Object.entries(changes).map(([address, actions]) => ({
			address,
			change: { actions },
		})),
	};
}

describe("destructiveChanges passes", () => {
	it("a plan with no resource changes", () => {
		expect(destructiveChanges({ format_version: "1.2" })).toStrictEqual([]);
	});

	it("creates, updates, reads and no-ops, which is what an import plans", () => {
		expect(
			destructiveChanges(
				plan({
					"cloudflare_dns_record.www": ["no-op"],
					"cloudflare_zone_setting.min_tls_version": ["update"],
					"cloudflare_r2_bucket.uploads": ["create"],
					"data.cloudflare_zone.kode": ["read"],
				}),
			),
		).toStrictEqual([]);
	});

	it("a resource that is forgotten, which leaves it in place", () => {
		expect(destructiveChanges(plan({ "cloudflare_ruleset.old": ["forget"] }))).toStrictEqual(
			[],
		);
	});
});

describe("destructiveChanges fails", () => {
	it("a resource whose block was removed, which plans a delete", () => {
		expect(
			destructiveChanges(plan({ "cloudflare_workers_kv_namespace.links": ["delete"] })),
		).toStrictEqual(["cloudflare_workers_kv_namespace.links (delete)"]);
	});

	it("a replace in either order", () => {
		expect(
			destructiveChanges(
				plan({
					"cloudflare_d1_database.kode": ["delete", "create"],
					"cloudflare_dns_record.www": ["create", "delete"],
				}),
			),
		).toStrictEqual([
			"cloudflare_d1_database.kode (delete, create)",
			"cloudflare_dns_record.www (create, delete)",
		]);
	});

	it.each([null, "No changes.", [], { resource_changes: "none" }, { resource_changes: [{}] }])(
		"on input that isn't a plan: %j",
		(input) => {
			expect(() => destructiveChanges(input)).toThrow(/not a plan/u);
		},
	);
});
