# 0010: Ship through squash-merged pull requests

**Status:** Accepted

## Context

Every push to `main` deploys to production once QA passes (`.github/workflows/ci.yml`). Until now changes went straight to `main`: the `deliver` skill ran QA and a local review, then pushed, so nothing stood between a commit and production except the agent following that skill, and `main` had no branch protection. The project is maintained by one person working mostly with coding agents, which run with the maintainer's own Git and GitHub credentials.

## Decision

- Changes reach `main` only through a pull request, enforced by a GitHub ruleset: the `QA`, `Commit messages` and `PR title` checks pass and every review thread is resolved first. No approval is required, since the maintainer can't approve their own pull requests.
- Pull requests are squash-merged, the only merge method allowed. The title becomes the commit subject on `main`, so it follows Conventional Commits, checked by `.github/workflows/pr-title.yml`.
- The maintainer merges by hand. Auto-merge is opt-in per pull request: `deliver --automerge` turns it on only once the review is clean.
- The repository admin can bypass the ruleset, for a hotfix when a pull request can't merge. Agents can't use that bypass: the `pre-push` hook refuses a push to `main` without `KODE_ALLOW_PUSH_TO_MAIN=1`, and `.claude/hooks/guard-main.mts` blocks that override, `--no-verify`, `--admin`, a merge without `--auto` and writes to the ruleset for Claude Code.
- No preview deploy per pull request for now.

## Alternatives considered

- **Keep pushing to `main`.** No extra step, but production is one mistaken push away, and the review lives only in the agent's session, with no record on GitHub.
- **Rebase or merge commits.** A rebase merge rewrites the commits and drops their signatures; merge commits keep them but make `main`'s history non-linear. Squash gives one signed, linear commit per pull request, at the cost of the branch's individual commits on `main` (they stay in the commit body and on the pull request).
- **No admin bypass.** Stricter, but a broken CI would leave no way to ship a fix.

## Consequences

- Every change gets a pull request with its checks and review on record, and production changes only on a merge.
- Shipping takes one more step, the merge, unless auto-merge was asked for.
- The admin bypass is a client-side guarantee for agents: GitHub sees an agent as the maintainer, so the hooks are what keep agents off it, and they only read command text. An agent without these hooks, or a call that goes around the shell, could still use the bypass.
- The `deliver` and `execute-plan` skills now differ from their artberri/skills templates; a refresh with `adapt-skill` must keep the pull request flow, or the template must gain it.
