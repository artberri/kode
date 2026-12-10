<!-- Board: ./board.md -->

# Plan: Per-plan autopilot markers on a board

## Goal

Let a board mix attended and unattended plans: the factory runs a board's plan that carries its own `**Autopilot:** on` line, and leaves the others to a session, while the board's order and dependencies still decide what is next. Today only a board-wide marker counts, so E2 can't run plans 02, 07, 08 and 09 on autopilot and the rest by hand.

## Behaviour

- **B1.** A board with no marker of its own, whose next ready plan carries `**Autopilot:** on`, yields that plan's next phase as the factory's next job. — _proved by:_ `scripts/factory/plans.board.test.ts`, "runs the next ready plan when it has its own marker"; `scripts/factory/next-job.test.ts`, "runs a marked plan of an unmarked board, skipping a board with no marker at all"
- **B2.** A board with no marker whose next ready plan has no marker yields no job, with a reason naming that plan as manual; the factory never skips over it to a later plan. — _proved by:_ `scripts/factory/plans.board.test.ts`, "waits for a session when the next ready plan has no marker, skipping no plan"
- **B3.** A plan waiting for a dependency that isn't ticked yields nothing, whether it is marked or not, as today. — _proved by:_ `scripts/factory/plans.board.test.ts`, "yields nothing for a plan waiting on a dependency, marked or not"
- **B4.** A board with its own marker behaves as today: every plan on it runs. — _proved by:_ `scripts/factory/plans.board.test.ts`, "runs every plan once the board has its own marker"
- **B5.** A folder whose board has no marker and none of whose plans has one is not on autopilot, as today. — _proved by:_ `scripts/factory/next-job.test.ts`, "is none for a board folder where neither the board nor a plan has a marker"
- **B6.** Naming a marked plan file of an unmarked board as the target yields its next phase, as today; naming an unmarked one yields "not on autopilot". — _proved by:_ `scripts/factory/next-job.test.ts`, "runs a marked plan of an unmarked board named as the target" and "is none for an unmarked plan of an unmarked board named as the target"

## Context

### Sources

- [brief.md](brief.md), Decisions taken while planning (Autopilot split).
- [0014](../../../docs/decisions/0014-unattended-plan-execution.md): "a board's marker covers its plans".

### Key files

| Area     | Files                                                                                                                                                                                                                                                                                                            |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Next job | [scripts/factory/next-job.mts](../../../scripts/factory/next-job.mts) (`folderJob`, `targetJob`), [scripts/factory/plans.mts](../../../scripts/factory/plans.mts) (`hasAutopilot`, `boardJob`, `planJob`)                                                                                                        |
| Tests    | [scripts/factory/next-job.test.ts](../../../scripts/factory/next-job.test.ts), [scripts/factory/plans.test.ts](../../../scripts/factory/plans.test.ts), [scripts/factory/fixtures/](../../../scripts/factory/fixtures/)                                                                                          |
| Skills   | [.claude/skills/create-plan/SKILL.md](../../../.claude/skills/create-plan/SKILL.md) (Autopilot plans), [references/board-template.md](../../../.claude/skills/create-plan/references/board-template.md), [.claude/skills/execute-plan/SKILL.md](../../../.claude/skills/execute-plan/SKILL.md) (Unattended runs) |
| Docs     | [docs/decisions/](../../../docs/decisions/README.md), [docs/DEPLOYMENT.md](../../../docs/DEPLOYMENT.md) (factory paragraph)                                                                                                                                                                                      |

### Contracts

- **`boardJob`** gains the board's own autopilot state: with a board marker every plan counts; without one, the first unticked plan whose dependencies are ticked runs only if its own text has the marker, else the board answers `none` with "`<plan>` is manual".
- **`folderJob`** treats a board folder as on autopilot when the board or any of its plans has the marker.
- **Decision record** (`docs/decisions/<next number>-autopilot-per-plan.md`): a plan's own marker on a board, amending 0014's "a board's marker covers its plans"; listed in the README.

## Open questions and risks

| #   | Question or risk                                                                                                                                                  | Source | Affects | Status                  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------- | ----------------------- |
| 1   | The workflow runs only from `main`, so the change is live only once merged; check it with `node scripts/factory/next-job.mts` against this board after the merge. | 0014   | Phase 1 | Resolved: a Verify step |

## Phase 1: Run a board's marked plans on autopilot ✅

**Description:** Teach the next-job script per-plan markers on a board, with fixtures, and say so in the skills and a decision record.

**Outside-in TDD checklist:**

- [x] Unit test (B1, B2, B3, B4): `boardJob` with a mixed fixture board (`fixtures/boards/b-mixed/`, in `plans.board.test.ts`: a ticked plan, a marked ready plan, an unmarked plan after it, a marked plan waiting on it)
- [x] Unit test (B5, B6): `nextJob` over a plans folder holding the mixed board, an unmarked board and a marked board; and with a plan-file target

**To-do:**

- [x] Change `boardJob` and `folderJob` as in Contracts; keep `hasAutopilot`'s rule (the marker sits above the first section)
- [x] Add the fixtures
- [x] Write the decision record and list it in [docs/decisions/README.md](../../../docs/decisions/README.md); its status is Proposed until the user accepts it
- [x] Update create-plan (Autopilot plans: a plan on a board may carry its own marker), the board template's marker line and execute-plan's Unattended runs where they mention the board's marker; update the factory paragraph in DEPLOYMENT.md

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] After the merge, `node scripts/factory/next-job.mts` names `02-short-link-codes.plan.md`, phase 1, as the next job. Run on the phase's branch with plan 01 ticked on the board; recheck on `main` after the merge.

## Next step

Plan complete. The board's next plan is `02-short-link-codes.plan.md`, on autopilot once 0029 is accepted and this merges.
