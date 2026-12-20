---
name: deliver
description: >-
    Take finished work from the working tree to a reviewed pull request in one move: branch, commit, rebase onto
    origin/main, run the QA checks, push the branch, open the pull request, review it and watch its checks. With
    `--automerge`, also set it to merge itself and watch the deploy. Use whenever the user wants to "ship", "ship it",
    "deliver", "commit and push this", "push this", "open a PR", "get this reviewed", "it's ready", "automerge", or
    invokes `/deliver`. Reach for it the moment the user says a chunk of work is finished, before looking at the
    changes yourself: it reads the state itself.
metadata:
    template-revision: "8"
---

# Deliver

Gets finished work to a reviewed pull request with as little ceremony as possible: the safe, conventional choices (branch name, what to commit, messages, PR title) are made automatically, so the user goes from a dirty working tree to a pull request ready to merge in one invocation.

**Operating principle:** decide and act, don't interrogate. Stop and ask only for the judgment calls the user must own: a secret inside the change, files that look unrelated to the change, a rebase conflict, a check that fails for a reason the change didn't cause or that you couldn't fix, or a review finding that needs a product decision.

This project ships **through pull requests, squash-merged into `main`** ([0010](../../../docs/decisions/0010-deploy-through-pull-requests.md)). A merge is the release: CI runs QA on `main` and deploys it to production. **The user merges.** The one exception is **auto-merge**, when the user passes `--automerge` or asks for it in this run: then GitHub merges the pull request itself once its checks pass and its review threads are resolved.

**Unattended runs:** when the system prompt says the run is unattended, follow [Unattended runs](#unattended-runs) wherever the steps below ask, stop or wait for the user.

**Guardrail:** you push branches and open pull requests; merging belongs to the user or to GitHub's auto-merge. So: no push to `main`, no `--admin`, and `gh pr merge` only as `gh pr merge --auto --squash` under auto-merge. The `pre-push` hook and `.claude/hooks/guard-main.mts` block the rest.

## Step 1: Read the current state

```sh
git fetch origin
git branch --show-current
git status --short --branch
git log --oneline origin/main..HEAD
gh pr view --json number,state,url,title,autoMergeRequest
```

`gh pr view` fails when the branch has no pull request; that is an answer, not an error. If there is nothing to commit, nothing ahead of `origin/main` and no open pull request, go to the edge cases at the end instead of the steps below.

## Step 2: Branch

- **On `main`:** create the branch where the work is: `git switch -c <type>/<slug>`, with `<type>` the Conventional Commits type of the change and `<slug>` a few kebab-case words for it (`fix/clipboard-frame-name`). Uncommitted changes come along. If local `main` had commits ahead of `origin/main`, they are on the branch now: point `main` back with `git branch -f main origin/main`, and say so in the report.
- **On a branch with an open pull request:** continue it; the push updates the pull request.
- **On a branch whose pull request is merged or closed:** stop and ask. New work belongs on a fresh branch from `origin/main`.
- **On another branch with no pull request:** use it.
- **Detached HEAD:** stop and ask the user to check out a branch.

## Step 3: Commit

**Keep the change coherent.** Look at the changed files. If some clearly don't belong to the same change as the rest (a fix to one feature plus an unrelated CI edit), ask whether to include them. The default is one coherent change per run.

**Keep secrets out.** Never stage a file of local secrets (`.env` and its variants, `.dev.vars`, private keys, credential files) unless the user asks for it: leave it out without asking, and say so in the report. Stop and ask only when a secret is inside what you would otherwise commit: a token, key or password in a changed or new file that belongs to the change. The repository is public.

**Tidy** happens on commit: the `pre-commit` hook formats staged files with oxfmt, and the `commit-msg` hook runs commitlint. Run nothing extra.

**Self-review** what you are about to commit against [docs/PRE_PR_REVIEW.md](../../../docs/PRE_PR_REVIEW.md): the "Always" list plus the sections matching what you touched. Do it before committing, so a fix is just another edit rather than an amend. If something you find is a settled convention rather than a defect, it belongs in [docs/KNOWN_NON_ISSUES.md](../../../docs/KNOWN_NON_ISSUES.md).

**Commit** with the `commit` skill if it is available: it checks the identity, scans for secrets, and splits the work into focused commits. Tell it the message convention below. If nothing is pending and the branch already has commits ahead of `origin/main`, skip committing.

Without the `commit` skill: stage by explicit path, never `git add -A`, keeping secrets out as above. Then commit with the convention below.

**Message convention:** Conventional Commits, `<type>(<scope>): <imperative summary>`, enforced by commitlint's conventional preset. `type` is `feat`, `fix`, `chore`, `build`, `refactor`, `docs`, `test` and so on, inferred from the diff; `scope` is the dominant area, and can be left out when there isn't one. Body lines stay at 100 characters or fewer. No ticket IDs.

## Step 4: Rebase and check

`git rebase origin/main` (step 1 fetched it).

On a conflict, stop: report the conflicting files and ask how to proceed. Never guess a resolution.

**Check** what is about to go out with the checks below, after the rebase so they see the commits as they will merge:

- **A failure the change caused:** fix it, commit the fix with step 3's rules, and run the checks again. If they still fail after two fixes, stop and ask.
- **A failure the change didn't cause** (a flaky test, something already broken on `main`): say why you think so, and ask whether to open the pull request anyway.
- Never skip, delete or loosen a test or a check to make it pass.

**Checks before pushing:** `bun run qa` (route types, lint, type check and tests). CI runs the same QA on the pull request, and the pull request can't merge until it passes.

## Step 5: Push and open the pull request

Push the branch with `git push -u origin HEAD`. When step 4 rewrote commits the remote branch already had, push with `git push --force-with-lease origin HEAD`: this is the pull request's own branch, so rewriting it is expected. Never a bare `--force`. If the push is rejected, the remote has commits you don't: stop and ask.

If the branch has no pull request yet, open one with `gh pr create --base main --title <title> --body-file <file>`:

- **Title:** a Conventional Commits subject, `<type>(<scope>): <imperative summary>`, because the squash merge makes it the commit subject on `main` and the `PR title` check runs commitlint on it. With one commit, use its subject; with several, one subject that sums them up.
- **Body:** what changed, why, and how it was checked, as `CONTRIBUTING.md` asks: the tests added, the checks step 4 ran, and for anything visible what was looked at in the browser. Ground it in the full diff (`git diff origin/main...HEAD`), and mention anything deliberate a reviewer would otherwise flag: it pre-empts the finding. End with a `Closes #<number>` line for each issue the change closes.

A pull request that already exists keeps its title and body; update them with `gh pr edit` only when the change has outgrown them. Never replace the body wholesale: the OCR review keeps its block in it, between `<!-- ocr_comment -->` and `<!-- /ocr_comment -->`. Read the current body, edit around that block, and write back the merged result.

## Step 6: Review the pull request

- **OCR review.** If the `ocr-review` skill is available, run it on the pull request without asking, with `--incremental` when it already has an OCR review. Skip it for docs-only changes or a very small, obvious change, and say so. When the OCR hook is on, it asks for the same review: run it once.
- **Address the findings.** If the review left open findings and the `address-pr-comments` skill is available, run it on the pull request. It shows a verdict table and waits for the user's confirmation, then commits and pushes the fixes, replies and resolves the threads. Otherwise, list the findings and ask how to proceed. `main` requires every review thread resolved before a merge.
- **When the review scored 1 or 2,** run `ocr-review --incremental` once on the fix commits; if it still scores below 3, stop and ask.

One bounded pass: at most that one re-review, then go on to step 7.

## Step 7: Watch the checks

`gh pr checks <number> --watch --interval 30`, for at most 10 minutes; past that, report the checks as pending. The required checks are `QA`, `Commit messages` and `PR title`. Right after `gh pr create` the checks may not be registered yet, and `--watch` then exits at once with nothing listed: wait until `gh pr checks <number>` lists them, then watch.

A failed check is a finding: name it and link its run, read its log (`gh run view <id> --log-failed`) and report the cause. If the change caused it, fix it with step 3's rules and push again; otherwise ask. Never re-run a job without asking.

## Step 8: Merge

- **By default, stop here.** The pull request waits for the user to review and squash-merge it.
- **Under auto-merge,** turn it on only when step 6 left no open finding and no score below 3, and no check failed in step 7: `gh pr merge <number> --auto --squash`. GitHub merges once the required checks pass and every thread is resolved. When a condition isn't met, leave auto-merge off and say which one.

After turning it on, follow the change to production. Poll `gh pr view <number> --json state,mergeCommit` about every 30 seconds for at most 10 minutes until it merges. Then find the run on `main` with `gh run list --branch main --commit <merge commit sha> --json databaseId,status,conclusion,url` and poll it the same way. A failed `QA` on `main` means nothing was deployed; a failed `Deploy` means production didn't update. Read the failing job's log and report the cause; never re-run the deploy or push a fix without asking.

## Step 9: Report

**Mark the noise as viewed** before reporting, so the user's review starts on production code: `bun run pr:mark-viewed <number>` marks the pull request's tests and Markdown files as viewed for the `gh` user. Run it after the last push, because GitHub clears a file's viewed mark when a push changes it. If it fails, say so in the report and go on.

Give the user the result plainly: the pull request's link and title, and its commits as a one-line recap of their subjects. Say which checks ran in step 4 and how they ended, what the review in step 6 found and what happened to each finding, and how the checks in step 7 ended. Then where the pull request stands: waiting for the user to merge, auto-merge on and waiting for GitHub, or merged and deployed, with the deploy run's link. Note any file left out of the commits and why, and anything left for the user to decide.

## Edge cases

- **Clean tree, an open pull request, nothing new:** report its state and its checks. Under auto-merge, review it with step 6 if it has no review yet, then go on from step 7.
- **Clean tree, commits ahead of `origin/main`, no pull request:** push the branch if it isn't, and go on from step 5.
- **Clean tree, nothing ahead of `origin/main`, no pull request:** there's nothing to ship. Say so rather than creating an empty branch.
- **The pull request is already merged:** report the merge and the deploy run on `main`.
- **`gh` isn't authenticated:** push the branch, then stop: say so, suggest `gh auth login`, and report the pull request as not opened. Never invent a pull request URL.
- **A review or a check never arrived:** deliver the result with it noted as pending. Never imply a change is clean, merged or deployed because nothing came in.

## Unattended runs

The `factory` workflow runs `execute-plan` and then this skill with nobody in the session ([0014](../../../docs/decisions/0014-unattended-plan-execution.md)), and its system prompt says the run is unattended. The steps above still apply; these rules replace each point where they ask, stop or wait for the user.

- **Every stop becomes a question.** Where a step says stop or ask (a secret inside the change, a rebase conflict, checks still failing after two fixes or failing for a reason the change didn't cause, a review below 3 after the re-review, a finding that needs a product decision), push what is safe and end with a **draft** pull request labelled `needs-input`, with the question numbered under **Questions**. Leave a file holding a secret out of the commits and describe it without quoting it. After a rebase conflict, `git rebase --abort` and push the branch as it was, naming the conflicting files.
- **Files that look unrelated** go in the commits and in the body, under **Decisions taken**.
- **Labels:** `gh pr create --label factory`; when the run ends with questions or things to check, also `--draft --label needs-input`. The draft state and `needs-input` always go together: the label is how the owner finds what waits for them, and a merge of a pull request that still has it starts nothing.
- **The body** keeps step 5's content and adds the sections the run needs, after it and around the OCR block: **Decisions taken** (each choice the agent made on its own, with its reason), **Questions** (numbered, each with a recommendation), **What to check** (what needs the user's eyes before merging) and **Follow-ups**. On a resumed pull request, keep the earlier sections, mark each answered question with its answer, and add the new ones.
- **Review:** always run `ocr-review` on the pull request, however small or docs-only the change: step 6's skip doesn't apply, because nobody in the run can judge it, and the review's post is the record that it ran. Then run `address-pr-comments`, telling it the run is unattended so it applies its own verdicts without waiting for confirmation. A finding that needs a product decision becomes a question, and its thread stays open. If the review can't run or can't post (the skill or its `ocr-reviewer` agent missing, a failing command, a refused post), say so under **What to check**, with the error, so the pull request ends as a `needs-input` draft.
- **Re-review the fixes:** when `address-pr-comments` pushed fixes, run `ocr-review --incremental` once more on them, however small, so the latest OCR review covers the head the merge gate judges ([0036](../../../docs/decisions/0036-risk-gated-factory-merges.md)). That review's findings, if any, go in the end state like the first's: don't loop a third time.
- **Mark as viewed:** skip step 9's `pr:mark-viewed`: a viewed mark belongs to the `gh` user, which here is the workflow's token, not the user who reviews.
- **Merge:** none. Stop at step 8 without auto-merge, even when a comment asks for it; the user merges every factory pull request.
- **End state,** checked before the run ends:
    - **Nothing to ask or check:** the pull request is ready (`gh pr ready <number>`) and has no `needs-input`.
    - **Questions or things to check** (**What to check** isn't empty): it is a draft, labelled `needs-input` (`gh pr edit <number> --add-label needs-input`), with a comment listing the questions or what to check.

    Either way, request the repository owner's review (`gh pr edit <number> --add-reviewer <owner>`, with the owner from `gh repo view --json owner`), on a resumed pull request too: a review request emails the owner whatever they watch, and a pull request or comment alone may not.
