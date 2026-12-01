import { describe, expect, it } from "vitest";

import { blockReason } from "./guard-secrets.mjs";

const event = (tool_name: string, tool_input: Record<string, unknown>) => ({
	tool_name,
	tool_input,
});

const BLOCKED = [
	event("Read", { file_path: "/repo/infra/.env" }),
	event("Read", { file_path: ".env" }),
	event("Read", { file_path: "/repo/.env.local" }),
	event("Read", { file_path: "/repo/.dev.vars" }),
	event("Read", { file_path: "/repo/.dev.vars.production" }),
	event("Edit", { file_path: "infra/.env", old_string: "a", new_string: "b" }),
	event("Write", { file_path: "infra/.env", content: "X=1" }),
	event("Grep", { pattern: "TOKEN", path: "infra/.env" }),
	event("Grep", { pattern: "TOKEN", glob: ".env*" }),
	event("Glob", { pattern: "**/.env" }),
	event("Bash", { command: "cat infra/.env" }),
	event("Bash", { command: "grep -c = ./infra/.env" }),
	event("Bash", { command: "set -a && . ./infra/.env && set +a && env" }),
	event("Bash", { command: "cp infra/.env.example infra/.env" }),
	event("Bash", { command: "head -c 10 '.dev.vars'" }),
	event("Bash", { command: "awk -F= '{print $1}' < .env.production" }),
];

const ALLOWED = [
	event("Read", { file_path: "/repo/infra/.env.example" }),
	event("Read", { file_path: "/repo/.dev.vars.example" }),
	event("Read", { file_path: "/repo/.envrc.md" }),
	event("Read", { file_path: "/repo/src/env.ts" }),
	event("Write", { file_path: "infra/.env.example", content: "X=" }),
	event("Bash", { command: "bun run infra:plan" }),
	event("Bash", { command: "cat infra/.env.example" }),
	event("Bash", { command: "git status --short" }),
	event("Bash", { command: "echo $HOME/.environment" }),
	event("Grep", { pattern: "dotenv", path: "src" }),
	event("Grep", { pattern: "infra/.env", path: "docs" }),
	event("Write", { file_path: "docs/DEPLOYMENT.md", content: "Fill in infra/.env and plan." }),
	event("Edit", { file_path: "AGENTS.md", old_string: "a", new_string: "never read .env" }),
	event("MultiEdit", { file_path: "plan.md", edits: [{ old_string: "a", new_string: ".env" }] }),
];

describe("guard-secrets", () => {
	it.each(BLOCKED)("blocks %j", (input) => {
		expect(blockReason(input)).not.toBeNull();
	});

	it.each(ALLOWED)("allows %j", (input) => {
		expect(blockReason(input)).toBeNull();
	});

	it("ignores an event with no tool input", () => {
		expect(blockReason({ tool_name: "Bash" })).toBeNull();
	});
});
