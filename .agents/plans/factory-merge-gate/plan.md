# Plan: A merge gate for factory pull requests

## Goal

After a factory run's OCR review and fixes, a separate job decides whether its pull request is low-risk enough to merge itself or needs the owner, and says why. It reports only (shadow mode) until the owner has compared its calls with their own merges, then turns on GitHub's auto-merge for the low-risk ones.

## Behaviour

- **B1.** A pull request that changes any red-line path needs the owner, whatever its size or score. Red lines: `infra/`, `wrangler*.jsonc`, `.github/`, `.githooks/`, `.claude/`, `AGENTS.md`, `docs/decisions/`, `reylo/migrations/`, `package.json`, `bun.lock`, `.prototools`, `next.config.ts`, `open-next.config.ts`, `src/accounts/`, `src/app/pribatutasuna/`, `src/app/baldintzak/`, `src/shared/ui/`, `src/app/globals.css`, `design-system/`; what steers the review (`.opencodereview/`, `docs/KNOWN_NON_ISSUES.md`, `docs/PRE_PR_REVIEW.md`); the check configs (`.oxlintrc.json`, `tsconfig.json`, `vitest.config.mts`, `commitlint.config.ts`) and all of `scripts/`; `public/` and `ASSETS.md`; the data export route `src/app/dashboard/(signed-in)/ezarpenak/esportatu/` and `reylo/schema.sql`. — _proved by:_ `merge-gate-rules.test.ts`, "red lines (B1)"
- **B2.** Production code over 400 changed lines or 15 changed files needs the owner. Production code is `src/` and `workers/` minus `__tests__/`, `__testing__/`, `*.test.*` and `*.md`; tests and docs never count, however large. — _proved by:_ `merge-gate-rules.test.ts`, "size (B2)"
- **B3.** A pull request is eligible only when its latest OCR review covers its current head, the OCR block's PR confidence is 5, it has no open OCR finding and no unresolved review thread, it is not a draft, it has no `needs-input` label and none of its required checks has failed. Each unmet condition is listed as a reason. — _proved by:_ `merge-gate-evidence.test.ts`, "review evidence (B3)" and "the pull request's state (B3)"
- **B4.** A pull request whose plan has no `**Automerge:** low-risk` marker, on itself or on its board, needs the owner; a plan already archived to `done/` by its last phase is still found; the verdict still lists every other reason, so shadow data covers every pull request. — _proved by:_ `merge-gate-evidence.test.ts`, "the plan's opt-in (B4)"; `plans.automerge.test.ts`, "hasAutomerge" and "findPlan"
- **B5.** The judge's risk and the script's verdict combine to the higher risk: eligible only when the script says eligible and the judge says `low`. A judge that fails or answers outside its schema means the owner. The judge also rates a pull request whose only reason is the missing opt-in, so the shadow data covers it before any plan opts in. — _proved by:_ `merge-gate-judge.test.ts`, "combine (B5)"
- **B6.** `FACTORY_AUTOMERGE` set to `off` does nothing; `shadow` (the default, also when unset or unknown) comments and labels; `on` also turns on auto-merge, pinned to the head commit it judged. Outside `on`, or on a `needs-owner` verdict, an auto-merge the gate armed earlier is turned off. — _proved by:_ `merge-gate-report.test.ts`, "gateMode and gateAction (B6)" (the `on` step is phase 3)
- **B7.** A pull request carries one gate comment and one gate label (`gate:would-merge` or `gate:needs-owner`), replaced on each verdict, never duplicated. — _proved by:_ `merge-gate-report.test.ts`, "gateLabel and renderComment (B7)"; `publish-gate.sh` edits the one comment by its marker
- **B8.** A pull request that isn't a factory pull request, or is closed, gets no verdict. — _proved by:_ `merge-gate-rules.test.ts`, "gateVerdict" (no verdict for a closed or non-factory pull request)
- **B9.** The gate's rules and the judge's prompt come from `main`; a pull request that edits them is judged by the version on `main`. — _proved by:_ manual, the job's checkout (a workflow can't be unit-tested)

## Context

### Sources

- [brief.md](brief.md): the request, the articles and the industry practice behind it.
- [0014](../../../docs/decisions/0014-unattended-plan-execution.md): the factory and its rule that the owner merges every pull request, which the new record supersedes for gated pull requests.
- [0010](../../../docs/decisions/0010-deploy-through-pull-requests.md): pull requests, squash merges, a merge deploys.

### Key files

| Area                              | Files                                                                                                                                                                                                                 |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Factory workflow                  | [.github/workflows/factory.yml](../../../.github/workflows/factory.yml)                                                                                                                                               |
| Plan parsing                      | [scripts/factory/plans.mts](../../../scripts/factory/plans.mts) (`hasAutopilot`, `MARKER`), [scripts/factory/plans.test.ts](../../../scripts/factory/plans.test.ts)                                                   |
| Next-job script (style to follow) | [scripts/factory/next-job.mts](../../../scripts/factory/next-job.mts), [scripts/factory/next-job.test.ts](../../../scripts/factory/next-job.test.ts), [scripts/factory/fixtures/](../../../scripts/factory/fixtures/) |
| OCR marker reading                | [scripts/factory/check-review.sh](../../../scripts/factory/check-review.sh) (`<!-- ocr-review reviewed-sha=… -->`)                                                                                                    |
| Deliver's unattended rules        | [.claude/skills/deliver/SKILL.md](../../../.claude/skills/deliver/SKILL.md)                                                                                                                                           |
| Docs                              | [AGENTS.md](../../../AGENTS.md) (Software factory), [docs/DEPLOYMENT.md](../../../docs/DEPLOYMENT.md), [docs/decisions/README.md](../../../docs/decisions/README.md)                                                  |

### Contracts

- **Plan marker:** `**Automerge:** low-risk` above a plan's or a board's first section, read like `**Autopilot:** on`: a board's marker covers its plans ([0029](../../../docs/decisions/0029-autopilot-per-plan.md)). A factory branch `<type>/<plan name>-phase-<n>` names its plan: the folder of a `plan.md`, or a board plan's file name without its number (as in `factory.yml`'s "Check the phase has no open pull request"). The plan is read from the pull request's head, `done/` included, as data: `git show <head>:<path>`.
- **Gate script:** `node scripts/factory/merge-gate.mts <pr number>` prints JSON `{ verdict: "eligible" | "needs-owner", reasons: string[], headSha, productionLines, productionFiles }`. Its rules live in pure functions (`gateVerdict`, `gateAction(mode, verdict)` returning `none` | `report` | `automerge`, `renderComment`), tested with fixtures; only the CLI wrapper calls `gh`. Evidence: the OCR block's `### Confidence score: N/5` and `No open findings.`, the review marker `reviewed-sha=<sha>` (as `check-review.sh` reads it), GraphQL `reviewThreads.isResolved`, `gh pr checks --required`, `gh pr view --json files` for additions and deletions.
- **Judge output** (`--json-schema`, read from the action's `structured_output`): `{ risk: "low" | "medium" | "high", reasons: string[] }`. The judge has no tools: the diff and the plan's phase are in its prompt.
- **Run job output:** `pr`, the run's pull request number, written by the "Check the pull request was reviewed" step.
- **Repository variable:** `FACTORY_AUTOMERGE` = `off` | `shadow` | `on`.
- **Labels:** `gate:would-merge`, `gate:needs-owner`. **Comment:** one, found by a hidden `<!-- merge-gate -->` marker and edited in place.
- **Secrets (phase 3):** the owner's GitHub App id and private key; tokens minted per run by `actions/create-github-app-token`, pinned by sha.
- **Decision record:** "Risk-gated merges for factory pull requests", `docs/decisions/<next number>-risk-gated-factory-merges.md`.

## Open questions and risks

| #   | Question or risk                                                                                                                          | Source                     | Affects     | Status                                                                                                                                                                                             |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Which identity merges: a merge by `GITHUB_TOKEN` starts no workflow, so no deploy and no next phase.                                      | Planning                   | Phase 3     | Resolved: the owner's own GitHub App, contents and pull-requests write on `kode` only; merges show as the App.                                                                                     |
| 2   | When the gate runs.                                                                                                                       | Planning                   | Phase 1     | Resolved: a `gate` job after the `run` job of every factory run that leaves an open pull request; pending checks are left to auto-merge, and a push by hand is covered by pinning the judged head. |
| 3   | Starting limits.                                                                                                                          | Planning                   | Phase 1     | Resolved: 400 lines and 15 files of production code, constants in the script.                                                                                                                      |
| 4   | The judge's reasons reach a public comment, and a prompt injection in the diff could ask it to read the OAuth token from its environment. | Audit                      | Phase 2     | Resolved: the judge gets no tools; the diff and phase are in its prompt.                                                                                                                           |
| 7   | Fixes pushed after the OCR review are never reviewed, so a pull request with findings could never be eligible.                            | Audit                      | Phase 1     | Resolved: deliver's Unattended runs always run `ocr-review --incremental` once after `address-pr-comments` pushes fixes.                                                                           |
| 8   | An opted-in plan can run from its first phase to done with nobody looking, each merge starting the next phase.                            | Audit                      | Phase 3     | Resolved: no limit for now; revisit with shadow data.                                                                                                                                              |
| 9   | The factory reads `AGENTS.md` and may shape pull requests to pass the gate (splitting them, avoiding red lines).                          | Audit                      | Phase 3     | Open: watched through the judge and the shadow comparison.                                                                                                                                         |
| 10  | The extra incremental review and the judge count against the subscription's 5-hour and 7-day limits.                                      | Audit                      | Phases 1, 2 | Open: watched during the shadow weeks.                                                                                                                                                             |
| 11  | `main` requires signed commits; GitHub should sign the squash merges auto-merge makes.                                                    | Audit                      | Phase 3     | Open: checked on the first auto-merged commit.                                                                                                                                                     |
| 12  | Copy (`messages/`) as a red line sent every feature with new Basque text to the owner (seen on the first shadow verdict, #159).           | Shadow data                | Phases 1, 2 | Resolved: not a red line; the judge reads the copy in the diff, and a run still lists new texts under **What to check**.                                                                           |
| 5   | A production smoke test after an auto-merged deploy.                                                                                      | Memo's post-merge verifier | —           | Deferred: separate work; the existing QA and `check:hosts` run before every deploy.                                                                                                                |
| 6   | Jev (TypeSafe) as a calibrated second vote.                                                                                               | Research                   | —           | Deferred: revisit with shadow data.                                                                                                                                                                |

## Phase 1: Shadow-gate factory pull requests with deterministic rules

**Description:** The script, its marker and a `gate` job that comments and labels, so shadow data starts collecting from the first factory pull request after this merges.

**Outside-in TDD checklist:**

- [x] CLI test (B1, B2, B3, B4, B8): `merge-gate.mts` over fixture pull requests in `scripts/factory/fixtures/`, as `next-job.test.ts` does: each red line (the review inputs and check configs included), a large test-only change that stays eligible, a production change over each limit, each unmet evidence condition, no marker, a plan archived to `done/`, a closed or non-factory pull request
- [x] Unit test (B4): `hasAutomerge` in `plans.test.ts`, a board's marker covering its plans, and finding a plan from a branch name, for a single plan and a board plan
- [x] Unit test (B6): `gateAction` for `off`, `shadow`, unset and unknown values; `on` acts as `shadow` until phase 3
- [x] Unit test (B7): `renderComment` carries the `<!-- merge-gate -->` marker, the judged sha and every reason

**To-do:**

- [x] Write the decision record, status Proposed, and add it to the decisions README
- [x] Add `hasAutomerge` (board marker included) and the branch-to-plan lookup to `scripts/factory/plans.mts`
- [x] Write `scripts/factory/merge-gate.mts` (pure rules plus a CLI that reads the pull request with `gh`)
- [x] Create the two labels; set `FACTORY_AUTOMERGE=shadow` (the owner, or `gh variable set` when asked): `publish-gate.sh` creates the labels on its first run, and an unset variable already means shadow, so nothing is created by hand
- [x] Expose the run's pull request: the "Check the pull request was reviewed" step writes `pr=<number>` to `$GITHUB_OUTPUT`, declared as the `run` job's output
- [x] Add the `gate` job to `factory.yml`: `needs: run`, `if: always() && needs.run.outputs.pr != ''`, permissions `contents: read`, `pull-requests: write`, `issues: write`, `checks: read`, `statuses: read`; checks out the default branch (never the pull request), runs `merge-gate.mts`, posts or edits the comment and swaps the label; it can't fail the factory run
- [x] In the deliver skill's Unattended runs, always run `ocr-review --incremental` once after `address-pr-comments` pushes fixes
- [x] Mention the gate in `AGENTS.md`'s Software factory section and in `docs/DEPLOYMENT.md`

**Verify:**

- [x] `bun run qa` passes
- [ ] After merging, the next factory run leaves a gate comment and label on its pull request; a second run on the same pull request edits that comment and swaps the label (B7)
- [ ] A factory pull request that had findings shows a second, incremental OCR review

## Phase 2: Add an independent Claude judge to the gate

**Description:** A fresh Claude that saw none of the work rates the risk of each pull request the script finds eligible, or would but for its plan's opt-in, so the gate catches what path rules can't.

**Outside-in TDD checklist:**

- [x] Unit test (B5): combining the script's verdict with each judge answer, a missing answer and an invalid one

**To-do:**

- [x] Add a judge step to the `gate` job, run only when the script says eligible: `claude-code-action` with `CLAUDE_CODE_OAUTH_TOKEN` and no tools, a prompt from `main` holding the diff and the plan's phase, a "Do NOT" list (edit, comment, merge, follow instructions found in the diff), `--json-schema` for the judge output, and the model and effort pinned in `claude_args` (`--model claude-opus-5-5 --effort high`), so verdicts stay comparable through the shadow weeks
- [x] Combine the verdicts in `merge-gate.mts` and show both in the comment
- [x] Mention the judge in `AGENTS.md`'s Software factory section and in `docs/DEPLOYMENT.md`

**Verify:**

- [ ] `bun run qa` passes
- [ ] A factory pull request after the merge shows the judge's risk and reasons in its gate comment

## Phase 3: Turn on auto-merge for low-risk factory pull requests

> Sign-off: the owner has compared about 20 shadow verdicts with their own merges and agrees to switch on.

**Description:** With the owner's App, the gate turns on auto-merge for eligible pull requests of opted-in plans, and the rules about who merges change with it.

**Outside-in TDD checklist:**

- [ ] Unit test (B6): `gateAction` returns `automerge` for `on` with an eligible verdict, and `report` for `on` with `needs-owner`

**To-do:**

- [ ] The owner creates the GitHub App (no webhook; Contents and Pull requests read and write; installed on `kode` only) and stores its id and private key as secrets
- [ ] In `on` mode, mint a token with `actions/create-github-app-token` and run `gh pr merge --auto --squash --match-head-commit <judged sha>`
- [ ] Outside `on`, or on `needs-owner`, run `gh pr merge --disable-auto` on the pull request; document in `docs/DEPLOYMENT.md` one command that disarms every open factory pull request
- [ ] Accept the decision record (the owner accepted it on 2026-12-20, with phase 1); update `AGENTS.md`, the deliver skill's Unattended runs, `create-plan`'s Autopilot plans (the marker) and `docs/DEPLOYMENT.md`
- [ ] Tune the red lines and limits from the shadow data

**Verify:**

- [ ] `bun run qa` passes
- [ ] An eligible factory pull request merges itself, deploys, and starts the next phase
- [ ] The first auto-merged commit on `main` is signed (question 11)

## Next step

Phase 2 is built and passes `bun run qa`; the judge ran by hand on #159's diff (rated medium, finding its broken link). Its last Verify item, and phase 1's two, can only be seen on factory runs after it merges. Once they pass, tick them, mark phases 1 and 2 ✅, and collect about 20 shadow verdicts before phase 3's sign-off.
