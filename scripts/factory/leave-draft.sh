#!/usr/bin/env bash
# The factory's stop rule (docs/decisions/0014, B12): a run that stopped before it finished
# (a failure, a cancel, the timeout, the turn cap, a usage limit, an expired token) leaves its work
# on a draft pull request labelled needs-input that says why, so nothing is lost and the user can
# answer with @claude. It requests the owner's review, which emails them whatever they watch.
# Run by .github/workflows/factory.yml, with:
#   GH_TOKEN    the job's token
#   OUTCOME     the job's status: failure or cancelled
#   RUN_URL     the run's page
#   PR_NUMBER   the pull request a comment run resumed, or empty
#   PLAN_NAME   the plan's name, and PHASE the phase, for a run started by hand
#   SIGNING_KEY the owner's SSH signing key, and OWNER_ID their user id: the commit is the owner's,
#               signed, from their noreply address (docs/decisions/0016)
set -euo pipefail

reason="The factory run stopped before it finished (${OUTCOME}). Its log says why: ${RUN_URL}. Answer here with @claude to carry on from what it left."

branch="$(git branch --show-current)"
if [ -z "$branch" ] || [ "$branch" = main ]; then
	if [ -n "${PR_NUMBER:-}" ]; then
		gh pr edit "$PR_NUMBER" --add-label needs-input --add-reviewer "$GITHUB_REPOSITORY_OWNER"
		gh pr comment "$PR_NUMBER" --body "$reason"
	else
		echo "The run stopped before it started a branch: nothing to leave."
	fi
	exit 0
fi

if [ -n "$(git status --porcelain)" ]; then
	key="$(mktemp)"
	trap 'rm -f "$key"' EXIT
	printf '%s\n' "$SIGNING_KEY" >"$key"
	git add --all
	# --no-verify: the run stopped, maybe on what a hook checks; its work is saved as it is.
	git -c user.name="$GITHUB_REPOSITORY_OWNER" \
		-c user.email="${OWNER_ID}+${GITHUB_REPOSITORY_OWNER}@users.noreply.github.com" \
		-c gpg.format=ssh -c user.signingkey="$key" -c commit.gpgsign=true \
		commit --no-verify --message "chore(factory): save the work of a stopped run"
fi
if ! git push "https://x-access-token:${GH_TOKEN}@github.com/${GITHUB_REPOSITORY}.git" "HEAD:refs/heads/${branch}"; then
	echo "::warning::Couldn't push ${branch}; its pull request keeps what was pushed before."
fi

number="${PR_NUMBER:-}"
if [ -z "$number" ]; then
	number="$(gh pr list --head "$branch" --state open --json number --jq '.[0].number // empty')"
fi
if [ -z "$number" ]; then
	gh pr create --draft --base main --head "$branch" --label factory --label needs-input \
		--title "chore(factory): finish ${PLAN_NAME:-the run} phase ${PHASE:-}" --body "$reason" \
		--reviewer "$GITHUB_REPOSITORY_OWNER"
	exit 0
fi
gh pr ready "$number" --undo || true
gh pr edit "$number" --add-label needs-input --add-reviewer "$GITHUB_REPOSITORY_OWNER"
gh pr comment "$number" --body "$reason"
