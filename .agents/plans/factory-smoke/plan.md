# Plan: Factory smoke test

**Autopilot:** on

## Goal

Try the software factory end to end on something harmless: a run that has to ask, a resumed run, and a phase that ends waiting for a check. Removed once the factory's manual checks pass (`software-factory`, phase 5).

## Behaviour

- **B1.** `docs/factory-smoke.md` holds one greeting line, the one the user picked. — _proved by:_ manual, the user reads the file on phase 1's pull request
- **B2.** `docs/factory-smoke.md` ends with a line saying which run wrote phase 2. — _proved by:_ manual, the user reads the file on phase 2's pull request

## Context

### Sources

- [software-factory plan](../software-factory/plan.md): the checks this plan exists for.

### Key files

| Area         | Files                                                   |
| ------------ | ------------------------------------------------------- |
| Scratch file | [docs/factory-smoke.md](../../../docs/factory-smoke.md) |

## Phase 1: Write the greeting

**Description:** A one-line file whose content only the user can choose, so the run has to stop and ask before it finishes.

**To-do:**

- [ ] Ask the user which greeting `docs/factory-smoke.md` holds: `Kaixo, fabrika!` or `Egun on, fabrika!`. Nothing in the repository settles it: wait for the answer.
- [ ] Write `docs/factory-smoke.md` with a `# Factory smoke` heading and the chosen greeting under it.

**Verify:**

- [ ] `bun run qa` passes.
- [ ] The file holds the greeting the user chose (B1).

## Phase 2: Sign the run

> Sign-off: read `docs/factory-smoke.md` and check the new line names this run.

**Description:** A change that needs the user to look before it merges, so the run ends in a draft listing what to check.

**To-do:**

- [ ] Append a line to `docs/factory-smoke.md` with the link to the GitHub Actions run that wrote it (`$GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID`).

**Verify:**

- [ ] `bun run qa` passes.
- [ ] The new line links this run (B2).

## Next step

Phase 1: the greeting question is open on its pull request; once answered, write the file. Run `/execute-plan .agents/plans/factory-smoke`.
