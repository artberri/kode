# Plan: Factory smoke test 2

**Autopilot:** on

## Goal

Try the factory's merge trigger and its full resume path on something harmless: a run that asks, a resume that finishes through `deliver`, a merge that starts the next phase, and a merge that must start nothing. Removed once the checks of `software-factory` phase 5 pass.

## Behaviour

- **B1.** `docs/factory-smoke-2.md` holds one line naming the colour the user picked. — _proved by:_ manual, the user reads the file on phase 1's pull request
- **B2.** `docs/factory-smoke-2.md` ends with a line saying which run wrote phase 2. — _proved by:_ manual, the user reads the file on phase 2's pull request

## Context

### Sources

- [software-factory plan](../software-factory/plan.md): the checks this plan exists for.

### Key files

| Area         | Files                                                       |
| ------------ | ----------------------------------------------------------- |
| Scratch file | [docs/factory-smoke-2.md](../../../docs/factory-smoke-2.md) |

## Phase 1: Write the colour

**Description:** A one-line file whose content only the user can choose, so the run has to stop and ask, and the answer resumes it.

**To-do:**

- [ ] Ask the user which colour `docs/factory-smoke-2.md` names: `gorria` or `urdina`. Nothing in the repository settles it: wait for the answer.
- [ ] Write `docs/factory-smoke-2.md` with a `# Factory smoke 2` heading and `Kolorea: <the chosen colour>` under it.

**Verify:**

- [ ] `bun run qa` passes.
- [ ] The file names the colour the user chose (B1).

## Phase 2: Sign the run

> Sign-off: read `docs/factory-smoke-2.md` and check the new line names this run.

**Description:** A change that needs the user to look before it merges, so the run ends in a draft labelled `needs-input`.

**To-do:**

- [ ] Append a line to `docs/factory-smoke-2.md` with the link to the GitHub Actions run that wrote it (`$GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID`).

**Verify:**

- [ ] `bun run qa` passes.
- [ ] The new line links this run (B2).

## Next step

Phase 1: waiting for the user's colour (`gorria` or `urdina`), asked on the phase's pull request; then write the file. Resume with an `@claude` comment, or run `/execute-plan .agents/plans/factory-smoke-2`.
