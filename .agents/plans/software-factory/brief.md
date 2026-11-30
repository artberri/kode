<!-- Written by create-plan from the conversation. Read-only once written. -->

# Brief: Software factory

## Description

Run plans written by `create-plan` without anyone in the session. A plan or board marked for autopilot is carried out in GitHub Actions one phase per run: each run ends in a pull request, reviewed by OCR as `deliver` does, that the user reviews and squash-merges. A run that gets stuck asks its questions in a draft pull request and stops; the user answers with `@claude` and it carries on. Merging a phase's pull request starts the next phase, or the next plan on the board whose dependencies are done. Writing plans stays manual.

## Sources

- No issue: this is tooling, outside the MVP milestone.
- [Decision 0010](../../../docs/decisions/0010-deploy-through-pull-requests.md): changes reach `main` only through squash-merged pull requests; the user merges; agents never push to `main`.
- Skills this builds on: [execute-plan](../../../.claude/skills/execute-plan/SKILL.md), [deliver](../../../.claude/skills/deliver/SKILL.md), [create-plan](../../../.claude/skills/create-plan/SKILL.md).
- Claude Code in GitHub Actions: <https://code.claude.com/docs/en/github-actions.md> and the action `anthropics/claude-code-action@v1` (<https://github.com/anthropics/claude-code-action>).
- Status line usage fields (`rate_limits.five_hour`, `rate_limits.seven_day`): <https://code.claude.com/docs/en/statusline.md>.

## Decisions taken while planning

1. **Runs in GitHub Actions only.** Cloud sessions stay a manual way to finish a stuck pull request.
2. **Auth: `CLAUDE_CODE_OAUTH_TOKEN`** from the user's subscription (`claude setup-token`), so there is no separate API bill; runs use the plan's usage limits.
3. **Opt-in per plan:** a plan or board joins with an `**Autopilot:** on` line. The first run starts by hand (`workflow_dispatch`); merges start the rest.
4. **A deterministic script picks the next job,** not the model: it reads `.agents/plans/` and runs in the workflow.
5. **Factory pull requests** carry a `factory` label, on the branch `execute-plan` names; only their merges start a job.
6. **One factory run at a time** across the repository.
7. **Phases that need the user to look** (UI changes, a `Proposed` decision record, the design-system artifact) still run, and end in a draft pull request labelled `needs-input` that says what to check.
8. **Unattended rules live in this repository's copies** of `execute-plan`, `deliver` and `create-plan`, not upstream in the artberri/skills templates.
9. **The OCR review runs on every factory pull request,** as `deliver` runs it now; `address-pr-comments` decides on its own, since the user reviews afterwards.
10. **Plugins in CI:** `ocr-review`, `address-pr-comments` and the `ocr-reviewer` agent load from the `artberri/skills` marketplace through the action's `plugin_marketplaces`.
11. **OCR at 1.14.5 everywhere.** The pin lives outside this repository (the artberri/skills plugin and the user's global settings); the user bumps it.
12. **Limits:** a 60-minute job timeout and a turn cap. A run that stops for any reason (timeout, turn cap, usage limit, failure) leaves its commits on a draft pull request labelled `needs-input` with the reason, and starts nothing after it. Stopping at 90% of the 5-hour or 7-day usage is deferred: no documented way exposes those numbers to a non-interactive run.
13. **`create-plan` gets an Unattended section:** when the user asks for autopilot, it raises every open question with its recommendation before writing, so the plan has no `Open` question left.
14. **No automatic merge:** the user merges every pull request, as 0010 says.
