#!/usr/bin/env bash
# Marks a pull request's test and Markdown files as viewed on GitHub, so the
# "Files changed" tab collapses them and the review starts on production code.
# Files already viewed are left alone. Needs gh, signed in with access to the
# repository.
#
# Usage: <script> [--dry-run] [--undo] [<pr>]
#   <pr>       the pull request number; defaults to the current branch's
#   --dry-run  list the files it would mark, and mark nothing
#   --undo     mark the matching files as not viewed instead
#
# It matches what lives in __tests__/ or __testing__/, *.test.ts(x) and *.md.
# Set PR_VIEWED_PATTERN to an extended regex to match something else.
set -euo pipefail

log() { printf 'pr-mark-viewed: %s\n' "$*" >&2; }
die() {
	log "error: $*"
	exit 1
}

pattern="${PR_VIEWED_PATTERN:-(^|/)__test(s|ing)__/|\.test\.tsx?$|\.md$}"
dry_run=false
undo=false
pr=""

while [ $# -gt 0 ]; do
	case "$1" in
	--dry-run) dry_run=true ;;
	--undo) undo=true ;;
	-h | --help)
		sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'
		exit 0
		;;
	-*) die "unknown option: $1" ;;
	*) pr="$1" ;;
	esac
	shift
done

command -v gh >/dev/null 2>&1 || die "gh is not installed"

if [ -z "$pr" ]; then
	pr="$(gh pr view --json number --jq .number 2>/dev/null)" ||
		die "no pull request for this branch: pass its number"
fi
case "$pr" in
'' | *[!0-9]*) die "not a pull request number: $pr" ;;
esac

repo="$(gh repo view --json owner,name --jq '.owner.login + " " + .name')"
owner="${repo% *}"
name="${repo#* }"

# shellcheck disable=SC2016 # GraphQL variables, not shell ones
query='
query($owner: String!, $name: String!, $number: Int!, $endCursor: String) {
	repository(owner: $owner, name: $name) {
		pullRequest(number: $number) {
			id
			files(first: 100, after: $endCursor) {
				nodes { path viewerViewedState }
				pageInfo { hasNextPage endCursor }
			}
		}
	}
}'

# shellcheck disable=SC2016 # jq variables, not shell ones
files="$(gh api graphql --paginate \
	-f query="$query" -F owner="$owner" -F name="$name" -F number="$pr" \
	--jq '.data.repository.pullRequest as $p | $p.files.nodes[] | [$p.id, .viewerViewedState, .path] | @tsv')"

if $undo; then
	mutation=unmarkFileAsViewed
	skip_state=UNVIEWED
	verb="not viewed"
else
	mutation=markFileAsViewed
	skip_state=VIEWED
	verb="viewed"
fi

count=0
while IFS=$'\t' read -r pr_id state path; do
	[ -n "$path" ] || continue
	printf '%s\n' "$path" | grep -Eq "$pattern" || continue
	[ "$state" != "$skip_state" ] || continue
	count=$((count + 1))
	if $dry_run; then
		printf '%s\n' "$path"
		continue
	fi
	# shellcheck disable=SC2016 # GraphQL variables, not shell ones
	gh api graphql \
		-f query='mutation($id: ID!, $path: String!) {
			'"$mutation"'(input: {pullRequestId: $id, path: $path}) { clientMutationId }
		}' \
		-f id="$pr_id" -f path="$path" >/dev/null
	printf '%s\n' "$path"
done <<EOF
$files
EOF

if $dry_run; then
	log "would mark $count file(s) as $verb on #$pr"
else
	log "marked $count file(s) as $verb on #$pr"
fi
