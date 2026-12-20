#!/usr/bin/env bash
# The factory's review rule: a run that ends with a pull request no OCR review has looked at hasn't
# finished, whatever it says (the deliver skill's Unattended runs). An OCR review's post ends with
# <!-- ocr-review reviewed-sha=<sha> -->. When no review on the pull request has that marker, this
# turns it back into a draft labelled needs-input, says why, and requests the owner's review, so a
# run can't look reviewed when it wasn't. Commits after the review are expected: the fixes of its
# findings come after it.
# Run by .github/workflows/factory.yml after a run that succeeded, with:
#   GH_TOKEN    the job's token
#   RUN_URL     the run's page
#   PR_NUMBER   the pull request a comment run resumed, or empty
#   PLAN_NAME   the plan's name, and PHASE the phase, for a run started by hand
# It writes pr=<number> to GITHUB_OUTPUT for an open pull request, which the merge gate job reads.
set -euo pipefail

# The run leaves its branch checked out, as the stop rule relies on; the phase's name is the fallback.
number="${PR_NUMBER:-}"
branch="$(git branch --show-current)"
if [ -z "$number" ] && [ -n "$branch" ] && [ "$branch" != main ]; then
	number="$(gh pr list --repo "$GITHUB_REPOSITORY" --head "$branch" --state open --json number \
		--jq '.[0].number // empty')"
fi
if [ -z "$number" ] && [ -n "${PLAN_NAME:-}" ]; then
	number="$(gh pr list --repo "$GITHUB_REPOSITORY" --state open --json number,headRefName \
		--jq "[.[] | select(.headRefName | endswith(\"/${PLAN_NAME}-phase-${PHASE:-}\"))][0].number // empty")"
fi
if [ -z "$number" ]; then
	echo "::warning title=No pull request::The run ended without an open pull request to check."
	exit 0
fi

state="$(gh pr view "$number" --repo "$GITHUB_REPOSITORY" --json state --jq .state)"
if [ "$state" != OPEN ]; then
	echo "Pull request #${number} is ${state}: nothing to check."
	exit 0
fi

echo "pr=$number" >>"${GITHUB_OUTPUT:-/dev/null}"
head="$(gh pr view "$number" --repo "$GITHUB_REPOSITORY" --json headRefOid --jq .headRefOid)"
reviewed="$(gh api --paginate "repos/${GITHUB_REPOSITORY}/pulls/${number}/reviews" \
	--jq '.[].body' | sed -n 's/.*<!-- ocr-review reviewed-sha=\([0-9a-f]*\) -->.*/\1/p' | tail -n 1)"
if [ -n "$reviewed" ]; then
	echo "Pull request #${number}: OCR reviewed ${reviewed}."
	exit 0
fi

echo "::warning title=No OCR review::Pull request #${number} has no OCR review."
gh pr ready "$number" --repo "$GITHUB_REPOSITORY" --undo || true
gh pr edit "$number" --repo "$GITHUB_REPOSITORY" --add-label needs-input
# GitHub refuses a review request from a pull request's author, and a comment run may resume one the
# owner opened: the label and the comment still go through.
author="$(gh pr view "$number" --repo "$GITHUB_REPOSITORY" --json author --jq .author.login)"
if [ "$author" != "$GITHUB_REPOSITORY_OWNER" ]; then
	gh pr edit "$number" --repo "$GITHUB_REPOSITORY" --add-reviewer "$GITHUB_REPOSITORY_OWNER"
fi
gh pr comment "$number" --repo "$GITHUB_REPOSITORY" --body "This run ended without an OCR review of this pull request (head \`${head}\`), which every factory pull request needs before it merges. Run \`/ocr-review ${number}\` in a session, or answer here with @claude to have a run review it. The run's log: ${RUN_URL}"
