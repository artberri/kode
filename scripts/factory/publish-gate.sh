#!/usr/bin/env bash
# Publishes the merge gate's verdict on a pull request (docs/decisions/0036): one comment, found by its
# hidden marker and edited in place, and one gate label, swapped for the other. Never fails the
# factory run: the verdict is a report.
# Usage: scripts/factory/publish-gate.sh <pull request number> <merge-gate.mts output, as JSON>
# Run by .github/workflows/factory.yml with GH_TOKEN, the job's token.
set -euo pipefail

number="$1"
result="$2"
repo="${GITHUB_REPOSITORY:-$(gh repo view --json nameWithOwner --jq .nameWithOwner)}"
marker="<!-- merge-gate -->"
would_merge="gate:would-merge"
needs_owner="gate:needs-owner"

if [ "$(jq -r '.skipped // empty' <<<"$result")" != "" ]; then
	echo "Pull request #${number}: $(jq -r .skipped <<<"$result")."
	exit 0
fi
if [ "$(jq -r .action <<<"$result")" = none ]; then
	echo "Pull request #${number}: the gate is off."
	exit 0
fi

body="$(jq -r .comment <<<"$result")"
label="$(jq -r .label <<<"$result")"
if [ "$label" = "$would_merge" ]; then
	other="$needs_owner"
else
	other="$would_merge"
fi

# Only the workflow's own comments count, so nobody else's comment can take the marker's place.
existing="$(gh api --paginate "repos/${repo}/issues/${number}/comments" \
	--jq ".[] | select(.user.login == \"github-actions[bot]\" and (.body | startswith(\"$marker\"))) | .id" |
	head -n 1)"
if [ -n "$existing" ]; then
	gh api --method PATCH "repos/${repo}/issues/comments/${existing}" -f body="$body" >/dev/null
else
	gh api --method POST "repos/${repo}/issues/${number}/comments" -f body="$body" >/dev/null
fi

gh label create "$would_merge" --repo "$repo" --color 0e8a16 --force \
	--description "The merge gate finds this pull request low-risk" >/dev/null
gh label create "$needs_owner" --repo "$repo" --color fbca04 --force \
	--description "The merge gate wants the owner to review this pull request" >/dev/null
gh pr edit "$number" --repo "$repo" --add-label "$label" --remove-label "$other"
echo "Pull request #${number}: $label."
