# 0034: Keep factory transcripts as encrypted artifacts

**Status:** Proposed

## Context

A factory run ([0014](0014-unattended-plan-execution.md)) leaves a pull request and a log, but not its conversation: when a run goes wrong, nobody can read what the agent saw, tried and decided, and `retro` and `capture-learnings` can't learn from unattended runs. Claude Code keeps every session's transcript on the runner, which is thrown away when the job ends. The repository is public, so a workflow artifact can be downloaded by any signed-in GitHub user, and a transcript can hold anything an agent read or printed.

## Decision

- **Every run that starts Claude Code keeps its transcripts as an artifact**, whatever its outcome: the session's `.jsonl` files under the runner's Claude Code `projects/` folder, subagents and tool results included, as one tarball per attempt, kept 90 days.
- **The tarball is encrypted with [age](https://age-encryption.org)** to the public keys in `scripts/factory/transcripts.recipients`, on its way from `tar` to the file, so the transcripts never reach the runner's disk or the log unencrypted. The workflow holds no new secret: a recipient is a public key.
- **The key is dedicated to this**, not the owner's signing key: it can be lost or rotated without touching anything else, and another reader is one more line in the recipients file.
- **age is a pinned release**, checked against its SHA-256 before it runs.
- **Keeping transcripts never changes a run's outcome:** both steps continue on error, so a missing transcript can't trigger the stop rule.
- **`scripts/factory/fetch-transcripts.sh` reads them:** it downloads what it hasn't fetched yet, decrypts it with the owner's private key, and lays the sessions out as Claude Code does, so `retro` reads them like local ones.

## Alternatives considered

- **Plain artifacts or the log:** public on a public repository.
- **A private repository for logs:** kept forever and searchable, but the workflow would hold a credential that writes outside this repository.
- **An R2 bucket:** private and kept as long as wanted, but needs a token, infrastructure and its own reader, for files nobody browses.
- **The owner's GPG key:** it has no encryption subkey, and adding one ties these logs to the key that signs the owner's commits.
- **The action's `execution_file`:** a summary in another format, which `retro` doesn't read.

## Consequences

- A run can be read after it ends, and unattended runs feed `retro` and `capture-learnings`.
- Artifacts expire after 90 days; only what `fetch-transcripts.sh` fetched before then stays, on the owner's machine.
- Losing every private key loses the transcripts encrypted to it, and only those.
- A run that changes `save-transcripts.sh` or the recipients file on its branch changes what its own transcripts go to; review catches it like any other change to `scripts/factory/`.
- Branches older than this change lack the script, so their runs keep no transcripts until they're rebased.
