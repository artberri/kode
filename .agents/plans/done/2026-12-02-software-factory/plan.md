# Plan: Software factory

## Goal

Carry out plans unattended in GitHub Actions, one phase per run, each ending in a reviewed pull request the user merges; questions go to a draft pull request, and a merge starts the next phase. The user plans and merges; everything between runs on its own.

## Behaviour

- **B1.** Only a plan or board with `**Autopilot:** on` ever runs unattended; any other plan is never picked, by hand or on a merge. — _proved by:_ `scripts/factory/plans.test.ts` (`hasAutopilot`) and `scripts/factory/next-job.test.ts` ("is none for a plan without the marker, even named explicitly", "covers a board's plans with the board's marker")
- **B2.** A run carries out exactly one phase, on the branch `execute-plan` names, and ends in a pull request labelled `factory`, reviewed by OCR as `deliver` does. — _proved by:_ manual, on the smoke plan after phase 4 merges (no test harness for Actions)
- **B3.** A run that gets stuck pushes what it has and opens a draft pull request labelled `needs-input`, with its questions numbered, then stops. A comment with `@claude` by someone with write access continues on the same branch and removes `needs-input`; anyone else's comment starts nothing. A run that finishes the phase marks the draft ready for review (`gh pr ready`); one that gets stuck again puts the label back with its new questions. — _proved by:_ manual, on the smoke plan's phase 1 after phase 4 merges
- **B4.** A phase that needs the user to look (a change to how the UI looks, a `Proposed` decision record, the design-system artifact) still runs, and ends in a draft pull request labelled `needs-input` that lists what to check. — _proved by:_ manual, on the smoke plan's phase 2 after phase 5 merges
- **B5.** Choices the agent makes on its own are listed under "Decisions taken" in the pull request body. — _proved by:_ manual, on the smoke plan after phase 4 merges
- **B6.** OCR findings are fixed or answered without waiting for confirmation; a finding that needs a product decision becomes a `needs-input` question. — _proved by:_ manual, on the first real autopilot plan (an OCR finding can't be provoked reliably)
- **B7.** Merging a pull request labelled `factory` starts the first ready job among the autopilot plans and boards: the next phase of its plan, or, when that plan is done, the next plan whose dependencies are done. When nothing is ready, the run log says why. Merging any other pull request starts nothing. — _proved by:_ `scripts/factory/plans.test.ts` (`planJob`, `boardJob`) and `scripts/factory/next-job.test.ts` ("picks the first ready job among the autopilot plans, skipping done/ and manual plans"); manual, on the smoke plan after phase 5 merges
- **B8.** A job whose next phase has an `Open` question that affects it, or whose plan depends on one not done, is reported as blocked and doesn't run. Plans under `done/` are never picked. A phase whose branch already has an open pull request doesn't start again: the run points to that pull request. — _proved by:_ `scripts/factory/plans.test.ts` ("planJob with open questions", "skips a plan whose dependencies aren't ticked") and `scripts/factory/next-job.test.ts` ("never reads a plan under done/"); manual for the open pull request, after phase 4 merges
- **B9.** One factory run at a time, in the order they start ([0015](../../../docs/decisions/0015-queue-factory-runs.md)): a run that arrives while another runs waits, and none is dropped. Each run stops at 60 minutes, its wait included, or at its turn cap. — _proved by:_ manual, on the smoke plan after phase 4 merges
- **B10.** The agent never merges and never pushes to `main`. — _proved by:_ the ruleset, the `pre-push` hook and `.claude/hooks/guard-main.test.ts`; manual, nothing reaches `main` from the smoke runs
- **B11.** `create-plan` asked for autopilot writes no plan with an `Open` question left, and marks it `**Autopilot:** on`. — _proved by:_ manual, a small autopilot plan asked for in a session after phase 2 merges (skills have no automated tests)
- **B12.** A run that stops for any reason (timeout, turn cap, usage limit, expired token, failure) leaves its commits on a draft pull request labelled `needs-input` that says why it stopped, and starts nothing after it. — _proved by:_ manual, by cancelling a smoke run after phase 4 merges

## Context

### Sources

- [brief.md](brief.md): the decisions taken while planning.
- [Decision 0010](../../../docs/decisions/0010-deploy-through-pull-requests.md): the pull request flow and the ruleset (`QA`, `Commit messages`, `PR title`, resolved threads).
- <https://code.claude.com/docs/en/github-actions.md>: the action's inputs (`prompt`, `claude_args`, `claude_code_oauth_token`, `plugins`, `plugin_marketplaces`, `trigger_phrase`), the permissions it needs, and who can trigger it (write access; `allowed_non_write_users` and `allowed_bots` widen it).
- GitHub Actions `concurrency`: a group holds at most one running and one pending run; a newer pending run cancels the older pending one.

### Key files

| Area            | Files                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Skills          | [.claude/skills/execute-plan/SKILL.md](../../../.claude/skills/execute-plan/SKILL.md), [.claude/skills/deliver/SKILL.md](../../../.claude/skills/deliver/SKILL.md), [.claude/skills/create-plan/SKILL.md](../../../.claude/skills/create-plan/SKILL.md) and its [plan](../../../.claude/skills/create-plan/references/plan-template.md) and [board](../../../.claude/skills/create-plan/references/board-template.md) templates (`.claude/skills` links to `.agents/skills`) |
| Workflows       | [.github/workflows/ci.yml](../../../.github/workflows/ci.yml) (toolchain setup, pinned SHAs), [.github/workflows/pr-title.yml](../../../.github/workflows/pr-title.yml) (title passed through `env`, never interpolated)                                                                                                                                                                                                                                                     |
| Guards          | [.claude/hooks/guard-main.mts](../../../.claude/hooks/guard-main.mts) (run by Node; its test imports it as `./guard-main.mjs`), [.claude/settings.json](../../../.claude/settings.json), [.githooks/pre-push](../../../.githooks/pre-push) (`bun install` sets `core.hooksPath` through `prepare`)                                                                                                                                                                           |
| OCR             | [.opencodereview/](../../../.opencodereview/)                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Tests and types | [vitest.config.mts](../../../vitest.config.mts) (the `node` project's `include`), [tsconfig.json](../../../tsconfig.json) (already includes `**/*.mts`)                                                                                                                                                                                                                                                                                                                      |
| Docs            | [CLAUDE.md](../../../CLAUDE.md), [docs/DEPLOYMENT.md](../../../docs/DEPLOYMENT.md), [docs/decisions/README.md](../../../docs/decisions/README.md)                                                                                                                                                                                                                                                                                                                            |
| Plans           | [.agents/plans/foundations/](../foundations/) (a real board to copy as a fixture)                                                                                                                                                                                                                                                                                                                                                                                            |

### Contracts

- **Plan marker:** a line `**Autopilot:** on` near the top of a `plan.md`, a `.plan.md` or a `board.md` (a board plan's first line may be `<!-- Board: ./board.md -->`). A board's marker covers its plans.
- **Next-job script:** `node scripts/factory/next-job.mts [<plan folder or file>]`. With a path, it looks at that plan or board; without one, at every autopilot plan and board under `.agents/plans/` (never `done/`), in folder order, and picks the first ready job. It prints one JSON object on stdout: `{"status":"ready","plan":"<path>","phase":<n>,"title":"<phase title>"}`, `{"status":"blocked","plan":"<path>","reason":"<why>"}` or `{"status":"none","reason":"<why>"}`, and exits 0 for all three; it exits non-zero only on a plan it can't read.
- **Board format the script reads:** `N. [ ] \`<file>\` — <text> (depends on: —)`or`(depends on: #1, #2)`, where the numbers are board items, not issues; the text before may hold issue references such as `(#9)`. A ticked item is `[x]`and may end with`| <branch>`.
- **Open questions the script reads:** the `Affects` column holds `Phase N`, `Phases N, M` or `—`; `Status` is `Open`, `Resolved` or `Deferred`.
- **Labels:** `factory` on every pull request a run opens; `needs-input` while it waits for the user.
- **Workflow:** `.github/workflows/factory.yml`, triggered by `workflow_dispatch` (input `plan`), `issue_comment` and `pull_request_review_comment` with `@claude` on a pull request labelled `factory`, and `pull_request` `closed` when merged with the `factory` label. No `concurrency` group: each run waits for the older ones ([0015](../../../docs/decisions/0015-queue-factory-runs.md)). Secret `CLAUDE_CODE_OAUTH_TOKEN`. Changes to it take effect only once merged into `main`.
- **Unattended signal:** `claude_args` carries `--append-system-prompt` saying the run is unattended, so it reaches `@claude` runs as well as the others; the skills read it to switch to their Unattended sections. Manual and merge runs also pass `prompt: /execute-plan <path>`; `@claude` runs take the comment as their instruction.
- **Smoke plan:** `.agents/plans/factory-smoke/`, `**Autopilot:** on`, two trivial phases writing to a scratch file under `docs/`. Phase 1 has a to-do that needs the user's choice, so its run must ask (an `Open` question would make the next-job script report it `blocked`, and no run would start); phase 2 is marked as needing the user to look. Added in phase 4 and finished there, so it is archived under `done/`. **Second smoke plan:** `.agents/plans/factory-smoke-2/`, the same shape, writing `docs/factory-smoke-2.md`, added in phase 5 for its checks after merge. Both, and their scratch files, are removed once those checks pass.

### Dependencies

- **Before phase 4, outside this repository:** bump OCR to 1.14.6 in the artberri/skills plugin and in the user's global settings rule; install the Claude GitHub App on the repository; add the `CLAUDE_CODE_OAUTH_TOKEN` secret (`claude setup-token`).
- Phase 4 needs decision 0015, accepted.
- Phases 2 to 5 wait for decision 0014 to be accepted: the user sets it to `Accepted`, on phase 1's pull request or after.
- The manual checks of phases 4 and 5 run after each phase merges: GitHub runs a workflow for `workflow_dispatch` and comments only from `main`.

## Open questions and risks

| #   | Question or risk                                                                                                                                                                                                                                                                                                                        | Source   | Affects     | Status   |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------- | -------- |
| 1   | The plugin in CI: load artberri/skills through `plugin_marketplaces`.                                                                                                                                                                                                                                                                   | Planning | Phase 4     | Resolved |
| 2   | OCR version: 1.14.6 everywhere; the pins live in the artberri/skills plugin and the user's global settings, which the user bumps.                                                                                                                                                                                                       | Planning | Phase 4     | Resolved |
| 3   | Pushes made with the Claude GitHub App's token should start the required checks (GitHub only skips pushes made with the default `GITHUB_TOKEN`); if they didn't, the pull request could never merge. They do: seen on #73.                                                                                                              | Planning | Phase 4     | Resolved |
| 4   | Stopping at 90% of the 5-hour or 7-day usage: the numbers are only in the status line's input, which isn't documented for non-interactive runs. Revisit when Claude Code exposes them; B12 covers a run cut short meanwhile.                                                                                                            | Planning | —           | Deferred |
| 5   | `address-pr-comments` decides without confirmation in an unattended run; the user reviews the pull request afterwards.                                                                                                                                                                                                                  | Planning | Phase 2     | Resolved |
| 6   | The repository is public: the action answers only users with write access, and bots only when listed in `allowed_bots`; the workflow sets neither `allowed_non_write_users` nor `allowed_bots`. Checked again after phase 4 merges.                                                                                                     | Audit    | Phase 4     | Resolved |
| 7   | The `@claude` text and pull request fields reach the workflow from users: pass them through `env`, never interpolate them into a script, as `pr-title.yml` does.                                                                                                                                                                        | Planning | Phases 4, 5 | Resolved |
| 8   | Running independent plans in parallel would conflict on `board.md`. One run at a time for now.                                                                                                                                                                                                                                          | Planning | —           | Deferred |
| 9   | `address-pr-comments` (from the plugin) may stop for confirmation despite the unattended instruction. Not seen yet: no smoke review left findings. Check it on the first factory run whose OCR review leaves findings; if it stops, `deliver`'s Unattended section fixes the findings itself, replies and resolves the threads instead. | Audit    | —           | Deferred |
| 10  | A pending run is cancelled when a newer one queues in a `concurrency` group, which would drop an `@claude` reply or a merge, and the cancelled run can't say so. Runs wait for older ones instead, with no group ([0015](../../../docs/decisions/0015-queue-factory-runs.md)).                                                          | Audit    | Phase 4     | Resolved |
| 11  | Starting a phase whose branch already has an open pull request would duplicate it. The workflow checks first and points to the open one (B8).                                                                                                                                                                                           | Audit    | Phase 4     | Resolved |
| 12  | The OAuth token from `claude setup-token` is tied to the user and expires; an expired or revoked token fails every run at login. The stop rule reports it (B12), and `DEPLOYMENT.md` says how to rotate it.                                                                                                                             | Audit    | Phase 4     | Resolved |
| 13  | A comment from an account without write access should start nothing (the job's `if` checks the author association and the pull request's author, and the action checks write access again). Untested: it needs a second GitHub account.                                                                                                 | Phase 4  | —           | Deferred |
| 14  | Cancelling a run partway should leave a draft labelled `needs-input` with the reason (B12). Untested: no smoke run was left to cancel. Check it the first time a real run is cancelled or times out.                                                                                                                                    | Phase 4  | —           | Deferred |
| 15  | The factory footer (`attribution.pr`) was missing from #81's body, though the other runs had it. Watch whether it keeps happening before chasing it.                                                                                                                                                                                    | Phase 5  | —           | Deferred |

## Phase 1: Record the decision ✅

**Description:** Write decision 0014 so the user can accept the approach before anything is built on it. Docs only.

**To-do:**

- [x] Write `docs/decisions/0014-unattended-plan-execution.md`, marked `Proposed`, with the sections the decisions README lists: Actions with the OAuth token; one phase per run; questions as draft pull requests; the merge chain picked by a deterministic script; one run at a time; the stop rule (B12); the user merges every pull request (0010); the 90% usage stop deferred, and why.
- [x] Add it to the list in `docs/decisions/README.md`.

**Verify:**

- [x] `bun run qa` passes.
- [x] The record is `Proposed`; phases 2 to 5 wait for the user to accept it.

## Phase 2: Teach the skills to run unattended ✅

**Description:** Add an Unattended section to `execute-plan`, `deliver` and `create-plan`, and the autopilot marker to the templates. Local behaviour stays as it is. Docs and skills only.

**To-do:**

- [x] `execute-plan`, Unattended: applies when the system prompt says the run is unattended. Never ask in the middle of a step: a blocking question ends the run with a draft pull request labelled `needs-input` and numbered questions (B3); small choices are made and listed under "Decisions taken" (B5); a phase that needs the user to look ends in a draft pull request listing what to check (B4); `Open` questions affecting the phase are asked the same way, before any code; the end of the phase is the end of the run, with no second phase (B2); always finish with `deliver` in its Unattended mode and the `factory` label.
- [x] `execute-plan`, Unattended, resuming on a pull request: read the answers in the comments, remove `needs-input`, carry on from the plan file; mark the draft ready (`gh pr ready`) when the phase is done, or put `needs-input` back with new questions (B3).
- [x] `deliver`, Unattended: never wait for the user; run `ocr-review` and `address-pr-comments`, telling it the run is unattended so it applies its own verdicts, and turn a finding that needs a product decision into a `needs-input` question (B6, risk 9); never turn on auto-merge; add the `factory` label; keep the pull request body's "Decisions taken" and questions.
- [x] `create-plan`, Unattended: when the user asks for autopilot or unattended execution, raise every open question with its recommendation before writing, record each answer as `Resolved`, mark each phase that will need the user to look, and write `**Autopilot:** on` (B11).
- [x] Add the `**Autopilot:**` line to `references/plan-template.md` and `references/board-template.md`.
- [x] Fix the comment in `references/board-template.md`: a done plan is ticked with its last phase's branch (`| <branch>`), not a short sha, as `execute-plan` step 7 says.
- [x] `CLAUDE.md`: a short section on the factory (autopilot marker, labels, how to resume with `@claude`, the user merges).

**Verify:**

- [x] `bun run qa` passes.
- [x] Each skill's local steps read as before; the Unattended sections only add.

## Phase 3: Pick the next job with a script ✅

**Description:** A small TypeScript script, run by Node like `guard-main.mts`, decides which phase runs next, so the choice is predictable and tested. The tests run the CLI's JSON output against fixtures; the parser underneath is a plain module.

**Outside-in TDD checklist:**

- [x] Unit test (B1): a plan without `**Autopilot:** on` gives `none`, also when named explicitly; a board's marker covers its plans; the marker is found after a `<!-- Board: ./board.md -->` first line.
- [x] Unit test (B7): the first phase without ✅ is `ready`; a plan with every phase ✅ moves to the next unticked board plan whose dependencies are ticked; nothing left gives `none` with a reason.
- [x] Unit test (B7): with no path, the script picks the first ready job across every autopilot plan and board in folder order, so a plan just moved to `done/` is skipped and an independent plan comes next.
- [x] Unit test (B8): an `Open` question whose `Affects` names the next phase (`Phase 2`, `Phases 2, 3`) gives `blocked`; `—`, `Resolved` and `Deferred` don't; an unticked dependency gives `blocked`; `done/` is never read.
- [x] Unit test: board items with issue references before `depends on:` (`(#9) (depends on: —)`) and ticked items ending in `| <branch>` parse as board items.
- [x] Unit test: a copy of the `foundations` board without a marker gives `none` (real formatting as a fixture).

**To-do:**

- [x] Write `scripts/factory/next-job.mts` and its parsing module, importing siblings as `./<name>.mjs` as `guard-main.test.ts` does, with fixtures under `scripts/factory/fixtures/`.
- [x] Add `scripts/**/*.test.ts` to the `node` project's `include` in `vitest.config.mts`.
- [x] Print the JSON contract above; exit non-zero only on an unreadable plan.

**Verify:**

- [x] `bun run qa` passes.
- [x] `node scripts/factory/next-job.mts .agents/plans/foundations` prints `none` (no marker).

## Phase 4: Run a phase on demand ✅

**Description:** The workflow that runs one phase, started by hand or by `@claude` on a factory pull request, with the stop rule, plus the smoke plan to try it on. The merge trigger comes in phase 5, once a run is proven.

**To-do:**

- [x] Read `marketplace.json` in artberri/skills for the marketplace and plugin names the action's `plugins` input needs (`<plugin>@<marketplace>`).
- [x] Write `.github/workflows/factory.yml` with `workflow_dispatch` (input `plan`) and `@claude` comments on pull requests labelled `factory`; permissions as narrow as the action allows; actions pinned to commit SHAs; `persist-credentials: false` where the action doesn't need them; no `concurrency` group, a first step waiting for older runs instead ([0015](../../../docs/decisions/0015-queue-factory-runs.md)); `timeout-minutes: 60`; no `allowed_non_write_users` or `allowed_bots` (B9, risk 6).
- [x] Steps: checkout; the toolchain and `bun install --frozen-lockfile` as in `ci.yml` (so the hooks, `guard-main` and `bun run qa` work); on `workflow_dispatch`, run the next-job script and stop unless `ready`; stop if the phase's branch already has an open pull request, and link it (B8); then `anthropics/claude-code-action` with `claude_code_oauth_token`, `plugin_marketplaces` and `plugins` for artberri/skills, `prompt: /execute-plan <path>` on `workflow_dispatch`, and `claude_args` with `--append-system-prompt` (the unattended signal), `--max-turns` and `--allowedTools`.
- [x] Stop rule (B12): a final step that runs when the action failed or was cancelled pushes the branch, opens or updates a draft pull request labelled `factory` and `needs-input`, and comments why the run stopped.
- [x] Pass every user-supplied value (comment body, pull request title, branch) through `env` (risk 7).
- [x] Create the `factory` and `needs-input` labels (`gh label create`, recorded in `DEPLOYMENT.md`).
- [x] `docs/DEPLOYMENT.md`: the Claude GitHub App, the `CLAUDE_CODE_OAUTH_TOKEN` secret and how to rotate it, the labels, and how to start the first run.
- [x] Add the smoke plan `.agents/plans/factory-smoke/` as the **Contracts** describe.

**Verify, before merge:**

- [x] `bun run qa` passes.

**Verify, after merge (manual):**

- [x] Starting the smoke plan by hand stops on phase 1's choice with a draft `needs-input` pull request (B3); answering with `@claude` removes the label, finishes the phase and marks the pull request ready, with "Decisions taken" (B2, B5). Passed on the second smoke plan (#80), after #76 and #78 fixed the resume path.
- [x] The required checks start on the bot's pull request (risk 3).
- [ ] `address-pr-comments` didn't stop for confirmation (risk 9); if it did, switch `deliver` to the fallback in a follow-up pull request. Deferred: no smoke review left findings.
- [ ] A comment from an account without write access starts nothing (B3, risk 6). Deferred (risk 13).
- [x] Starting the smoke plan by hand again while its pull request is open points to it and starts nothing (B8).
- [ ] Cancelling a run mid-way leaves a draft `needs-input` pull request with the reason (B12). Deferred (risk 14).
- [x] No run pushes to `main` or merges (B10).

## Phase 5: Start the next phase on merge ✅

**Description:** Close the loop: merging a factory pull request starts the next job.

**To-do:**

- [x] Add `pull_request` `closed` to `factory.yml`, gated on `merged` and the `factory` label; run the next-job script with no path and start the run only when `ready`, logging the reason otherwise (B7, B8).
- [x] A pull request still labelled `needs-input` when merged starts nothing (B12).
- [x] Add the second smoke plan `.agents/plans/factory-smoke-2/` as the **Contracts** describe: the first one finished in phase 4.

**Verify, before merge:**

- [x] `bun run qa` passes.

**Verify, after merge (manual):**

- [x] Merging this phase's pull request starts nothing: it has no `factory` label (B7).
- [x] Starting `factory-smoke-2` by hand stops on phase 1's choice in a draft labelled `needs-input`; answering with `@claude` finishes the phase through `deliver`: the answer marked in the body, **Decisions taken**, the OCR review, the owner's review requested, and the pull request marked ready (B2, B3, B5); `address-pr-comments` doesn't stop for confirmation if the review leaves findings (risk 9). Passed on #80, except OCR, skipped for a docs-only change, so risk 9 is deferred.
- [x] Merging phase 1's pull request starts phase 2, which ends in a draft labelled `needs-input` listing what to check (B4, B7).
- [x] Merging phase 2's draft while it still has `needs-input` starts nothing (B12); with nothing left, a run started by hand reports `none` (B7).
- [ ] A comment from an account without write access starts nothing, and cancelling a run partway leaves a draft labelled `needs-input` with the reason (B3, B12, risk 6), carried over from phase 4. Deferred (risks 13, 14).
- [x] Remove both smoke plans and their scratch files (`docs/factory-smoke.md`, `docs/factory-smoke-2.md`) in a follow-up pull request.

## Next step

Done: every phase is merged and the plan is archived. The deferred risks (9, 13, 14, 15) are checked on the first real autopilot plan that hits them.
