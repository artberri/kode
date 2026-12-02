# 0016: Factory commits are the owner's, signed with a key of theirs

**Status:** Proposed

## Context

[0014](0014-unattended-plan-execution.md) runs plan phases unattended with the Claude GitHub App. Its commits came out as `claude[bot]`, unsigned, with a `Co-Authored-By: Claude` trailer. The ruleset on `main` requires signed commits, and GitHub checks every commit of a pull request against it, not only the squash merge, so no factory pull request could merge. The owner is accountable for every line the factory writes: a commit authored by Claude, or naming Claude as a co-author, says otherwise.

## Decision

- **Every factory commit is the owner's.** Author and committer are the repository owner, from their GitHub noreply address (`<id>+<login>@users.noreply.github.com`), not their personal one, with no `Co-authored-by` trailer.
- **Signed with a dedicated SSH signing key on the owner's account,** held as the repository secret `FACTORY_SSH_SIGNING_KEY`. The action signs the run's commits with it, and the stop rule its own. GitHub shows them as Verified, so the signed-commit rule stays.
- **Pull requests and comments stay the Claude App's.** The App opens and comments; the owner merges. A comment run starts only on a `factory` pull request opened by the App, the job's token (a stopped run's draft) or the owner, and the action's untrusted-author guard (`restrict_untrusted_prs`) is off for them, since the code they hold is the factory's own.

## Alternatives considered

- **Drop the signed-commit rule:** squash merges are signed by GitHub anyway, but unsigned commits would be normal on branches, and the owner wants the rule.
- **Commit through GitHub's API (`use_commit_signing`):** verified, but as the App, and it skips the git hooks and the rebase and push `deliver` relies on.
- **A personal access token for everything:** the pull requests would be the owner's too, but GitHub never notifies anyone of their own actions, so the factory would lose its way to tell the owner, the review request.

## Consequences

- The factory's commits look like the owner's own work, and are: the owner reviews and merges each pull request.
- The signing key can sign as the owner but not push or read anything. A leak lets someone forge the owner's signature until the key is removed from the account; rotating it is a new key on the account and `gh secret set`.
- Turning `restrict_untrusted_prs` off is safe only while the job's `if` limits comment runs to pull requests the App, the job's token or the owner opened, and a label only people with write access can add.
