import { describe, expect, it } from "vitest";

import { evidence, file, HEAD, reasonsOf, verdictOf } from "./__testing__/gate-evidence.js";
import { gateVerdict, type ChangedFile } from "./merge-gate-rules.mjs";

const RED_LINES = [
	"infra/main.tf",
	"wrangler.jsonc",
	"wrangler.redirect.jsonc",
	".github/workflows/factory.yml",
	".githooks/pre-commit",
	".claude/settings.json",
	".agents/skills/deliver/SKILL.md",
	"AGENTS.md",
	"docs/decisions/0036-risk-gated-factory-merges.md",
	"reylo/migrations/0007_x.sql",
	"reylo/schema.sql",
	"package.json",
	"bun.lock",
	".prototools",
	"next.config.ts",
	"open-next.config.ts",
	"src/accounts/domain/account.ts",
	"src/app/pribatutasuna/privacy.eu.mdx",
	"src/app/baldintzak/terms.eu.mdx",
	"src/app/dashboard/(signed-in)/ezarpenak/esportatu/route.ts",
	"src/shared/ui/button.tsx",
	"src/app/globals.css",
	"design-system/tokens.json",
	".opencodereview/rules.md",
	"docs/KNOWN_NON_ISSUES.md",
	"docs/PRE_PR_REVIEW.md",
	".oxlintrc.json",
	"tsconfig.json",
	"vitest.config.mts",
	"commitlint.config.ts",
	"scripts/factory/merge-gate.mts",
	"public/logo.svg",
	"ASSETS.md",
];

describe("gateVerdict", () => {
	it("is eligible when every rule passes", () => {
		expect(verdictOf()).toStrictEqual({
			verdict: "eligible",
			reasons: [],
			headSha: HEAD,
			productionLines: 10,
			productionFiles: 1,
		});
	});

	it("gives no verdict to a pull request without the factory label, or one that isn't open (B8)", () => {
		expect(gateVerdict(evidence({ labels: [] }))).toBeUndefined();
		expect(gateVerdict(evidence({ state: "CLOSED" }))).toBeUndefined();
		expect(gateVerdict(evidence({ state: "MERGED" }))).toBeUndefined();
	});
});

describe("red lines (B1)", () => {
	it.each(RED_LINES)("needs the owner for %s, however small", (path) => {
		const verdict = verdictOf({ files: [file(path, 1)] });
		expect(verdict.verdict).toBe("needs-owner");
		expect(verdict.reasons).toContain(`it changes ${path}, a red line`);
	});

	it("lets a change to the copy through: its wording is left to the judge", () => {
		expect(reasonsOf({ files: [file("messages/eu.json", 40)] })).toStrictEqual([]);
	});

	it("counts a file moved out of a red line as touching it", () => {
		const moved = {
			path: "src/shed/x.ts",
			previousPath: "scripts/x.ts",
			additions: 0,
			deletions: 0,
		};
		expect(reasonsOf({ files: [moved] })).toContain("it changes scripts/x.ts, a red line");
	});

	it("doesn't take a lookalike for a red line", () => {
		const files = [file("src/shed/messages/x.ts"), file("src/shed/scripts/y.ts")];
		expect(reasonsOf({ files })).toStrictEqual([]);
	});

	it("lists at most five paths and counts the rest", () => {
		const files = Array.from({ length: 8 }, (_, index) => file(`infra/${String(index)}.tf`));
		const reasons = reasonsOf({ files });
		expect(reasons).toHaveLength(6);
		expect(reasons.at(-1)).toBe("it changes 3 more red-line paths");
	});
});

function productionFiles(count: number): ChangedFile[] {
	return Array.from({ length: count }, (_, index) => file(`src/shed/f${String(index)}.ts`, 1));
}

describe("size (B2)", () => {
	it("lets a huge change to tests and docs stay eligible", () => {
		const files = [
			file("src/shed/domain/floor.ts"),
			file("src/shed/domain/__tests__/floor.test.ts", 3000),
			file("src/shed/infrastructure/__testing__/fake.ts", 3000),
			file("src/shed/ui/__tests__/x.test.tsx", 3000),
			file("docs/GUIDE.md", 3000),
			file("src/shed/README.md", 3000),
		];
		expect(verdictOf({ files }).verdict).toBe("eligible");
	});

	it("allows 400 lines of production code and refuses 401, deletions included", () => {
		expect(
			verdictOf({ files: [{ path: "src/shed/a.ts", additions: 300, deletions: 100 }] })
				.verdict,
		).toBe("eligible");
		const over = [{ path: "src/shed/a.ts", additions: 300, deletions: 101 }];
		expect(reasonsOf({ files: over })).toStrictEqual([
			"it changes 401 lines of production code, over 400",
		]);
	});

	it("counts workers/ as production code", () => {
		expect(reasonsOf({ files: [file("workers/jobs/a.ts", 401)] })).toHaveLength(1);
	});

	it("allows 15 production files and refuses 16", () => {
		expect(verdictOf({ files: productionFiles(15) }).verdict).toBe("eligible");
		expect(reasonsOf({ files: productionFiles(16) })).toStrictEqual([
			"it changes 16 production files, over 15",
		]);
	});
});
