# 0029: A plan on a board can carry its own autopilot marker

**Status:** Accepted

## Context

[0014](0014-unattended-plan-execution.md) makes autopilot opt-in per plan or board, and "a board's marker covers its plans": a board is either all unattended or all manual. The short links board (E2) mixes both. Some of its plans set patterns the rest follow (the aggregate, the KV sync, the redirect), need checks a run can't make (route precedence, a real phone, latency) or need the owner outside the code (the Safe Browsing key), so they run in a session. Others are pure domain or follow those patterns, and can run unattended. Splitting the epic into two boards would break the one order of dependencies between its plans.

## Decision

- **A plan on a board may carry its own `**Autopilot:** on` line,** above its first section, as a plan alone does.
- **A board with its own marker** runs every plan on it, as 0014 says; its plans' markers change nothing.
- **A board without one** is on autopilot when any of its plans has the marker. The factory's next job on it is still the first unticked plan whose dependencies are all ticked: it runs if that plan has the marker, and otherwise the board waits for a session, naming that plan as manual. The factory never skips a manual plan to start a later marked one.
- **The next-job script decides,** as 0014 says: `boardJob` and `folderJob` in `scripts/factory/`, with tests over fixture boards.

## Consequences

- One board keeps the epic's order and dependencies while its plans run attended or unattended, each as its own text says.
- A manual plan holds up the marked plans after it on the board until its last pull request merges. That merge isn't a factory pull request, so it starts nothing: the owner starts the next autopilot stretch by hand (`workflow_dispatch`).
- Whether a board runs unattended is no longer read from its board alone: a reader checks its plans' first lines too.
- This holds while one board runs one plan at a time, as 0014 assumes; running a board's independent plans in parallel needs another decision.
