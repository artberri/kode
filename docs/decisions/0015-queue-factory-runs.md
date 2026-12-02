# 0015: Queue factory runs in the order they start

**Status:** Proposed

## Context

[0014](0014-unattended-plan-execution.md) runs one factory run at a time with the workflow's single, non-cancelling `concurrency` group, which holds one running and one pending run; a pending run replaced by a newer one was to comment on its pull request to ask for `@claude` again. GitHub cancels a replaced pending run before any of its steps start, so that run can't comment: the `@claude` reply or merge that started it would be dropped with nothing to say so. A follow-up job with `if: cancelled()` can't tell a run cancelled while waiting from one cancelled mid-way, and can only be tried once the workflow is on `main`.

## Decision

This record replaces the "One run at a time" point of 0014; the rest of 0014 stands.

- **The factory workflow has no `concurrency` group.** Its first step waits while any older factory run (a lower run id) is still queued or in progress, so runs go one at a time, in the order they started, and none is dropped.
- **The wait counts toward the run's 60 minutes.** A run that waits too long stops under 0014's stop rule, which says why on its pull request.

## Alternatives considered

- **Keep the `concurrency` group** and accept the dropped run: simpler, but a dropped `@claude` reply looks answered to the user and nothing happens.
- **A `concurrency` group plus a job that comments when the run is cancelled:** it can't tell waiting from running, and depends on behaviour that can't be checked before merging.

## Consequences

- No `@claude` reply or merge is lost; a busy factory only delays them.
- Every waiting run holds a runner and polls the Actions API every 30 seconds, which is free on a public repository.
- A run stuck behind a long one can time out before it starts its own work, leaving its reason on the pull request; the user answers `@claude` again.
