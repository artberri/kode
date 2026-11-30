import { describe, expect, it } from "vitest";

import { blockReason } from "./guard-main.mjs";

describe("guard-main", () => {
	it.each([
		"git push origin main",
		"git push origin HEAD:main",
		"git push -f origin +main",
		"git push origin feat/x:refs/heads/main",
		"git -C . push origin main",
		"git push --no-verify origin feat/x",
		"git push --all",
		"KODE_ALLOW_PUSH_TO_MAIN=1 git push",
		"export KODE_ALLOW_PUSH_TO_MAIN=1",
		"git -c core.hooksPath=/dev/null push",
		"git config core.hooksPath /tmp",
		"git config --global core.hooksPath /tmp/hooks",
		"git config --unset core.hooksPath",
		"gh pr merge 12 --squash",
		"gh pr merge --admin --squash 3",
		"gh api -X PUT repos/a/b/branches/main/protection",
		"gh api repos/{owner}/{repo}/rulesets -f name=x",
		"gh api --method=DELETE repos/a/b/rulesets/1",
		"cd x && git push origin main",
		"git push origin --delete main",
	])("blocks %s", (command) => {
		expect(blockReason(command)).not.toBeNull();
	});

	it.each([
		"git push -u origin HEAD",
		"git push origin feat/main-page",
		"git push --force-with-lease origin HEAD",
		"git commit -m 'never git push origin main'",
		"gh pr merge 12 --auto --squash",
		"gh pr merge 12 --disable-auto",
		"gh api repos/a/b/rulesets",
		"gh api -X GET repos/a/b/branches/main/protection",
		"git config core.hooksPath .githooks",
		"git config --get core.hooksPath",
		"git config core.hooksPath",
		"git -c core.hooksPath=.githooks status",
		"rg core.hooksPath",
		"git commit -m 'point core.hooksPath at /tmp'",
		"git push",
		"bun run qa",
	])("allows %s", (command) => {
		expect(blockReason(command)).toBeNull();
	});
});
