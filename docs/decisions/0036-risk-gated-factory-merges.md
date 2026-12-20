# 0036: Risk-gated merges for factory pull requests

**Status:** Proposed

## Context

[0014](0014-unattended-plan-execution.md) has the owner merge every factory pull request, and the factory never merges. Each one is reviewed by OCR and fixed before it reaches the owner, yet a small, green, well-reviewed change waits for the same merge as a risky one, and each merge starts the next phase, so the owner is the factory's bottleneck.

The practice this follows: deterministic red lines no model can override (size, migrations, infrastructure and CI, auth), an independent second risk call where the higher risk wins, shadow mode before any action, approval tied to the commit that was judged, and one off switch.

## Decision

- **A gate job judges each factory pull request after its run.** `merge-gate.mts` reads the pull request and says `eligible` or `needs-owner`, listing every reason. Its rules are the red-line paths, the size limits (400 changed lines or 15 files of production code; tests and docs never count), the evidence of the OCR review of the current head (confidence 5, no open finding, no unresolved thread, not a draft, no `needs-input`, no failed required check) and an opt-in marker.
- **Opt-in per plan:** `**Automerge:** low-risk` above a plan's or a board's first section, read like `**Autopilot:** on` ([0029](0029-autopilot-per-plan.md)). Without it a pull request needs the owner, and the verdict still lists the other reasons.
- **The gate comes from `main`.** The job checks out the default branch, reads the pull request through the API as data and installs nothing, so a pull request can't change the rules that judge it. It reads the plan's marker from the default branch too, so a run can't opt its own pull request in, and the skills that drive the factory (`.agents/skills/`, linked from `.claude/skills`) are red lines.
- **Shadow first.** `FACTORY_AUTOMERGE` is `off`, `shadow` (the default) or `on`. Shadow leaves one comment and one label (`gate:would-merge` or `gate:needs-owner`) per pull request, replaced on each verdict. Nothing merges until the owner has compared the verdicts with their own merges and sets `on`.
- **Later phases of the plan** add an independent Claude judge whose risk is combined with the script's, the higher winning, and the auto-merge itself, with a token that lets the merge start the deploy and the next phase. Accepting this record is part of that last phase; until then the owner merges every pull request.

## Consequences

- Shadow mode changes no merge: it adds a comment, a label and one more incremental OCR review after fixes, which count against the subscription's limits.
- The red lines and limits are guesses until the shadow data tunes them. They live as constants in the script, changed in a pull request that is itself a red line.
- A factory that reads `AGENTS.md` could shape its pull requests to pass the gate. The judge and the shadow comparison are what watch for it.
- Supersedes [0014](0014-unattended-plan-execution.md)'s rule that the owner merges every factory pull request, for gated pull requests only, once this record is accepted.
