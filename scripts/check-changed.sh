#!/usr/bin/env bash
# The checks before each commit, without paying for the generated files three times: generates
# the copy, the queries and the route types once, then lints the changed files, type-checks the
# project and runs the tests related to the changed files (the tests themselves, and those that
# import a changed module). `bun run qa` stays the full gate before a push.
#
# Usage: scripts/check-changed.sh [file...]   (or: bun run check:changed [file...])
# With no files, it checks what differs from HEAD: staged, unstaged and untracked files.
set -euo pipefail

cd "$(dirname "$0")/.."

BIN="node_modules/.bin"

files=()
if [[ $# -gt 0 ]]; then
	files=("$@")
else
	while IFS= read -r file; do
		files+=("$file")
	done < <(
		git diff --name-only HEAD --
		git ls-files --others --exclude-standard
	)
fi

# Deleted files have nothing left to lint or relate tests to.
existing=()
code=()
for file in "${files[@]+"${files[@]}"}"; do
	[[ -f "$file" ]] || continue
	existing+=("$file")
	case "$file" in
	*.ts | *.tsx | *.mts | *.cts | *.js | *.jsx | *.mjs | *.cjs) code+=("$file") ;;
	esac
done

bun run paraglide
bun run queries
"$BIN/next" typegen >/dev/null

if [[ ${#code[@]} -gt 0 ]]; then
	"$BIN/oxlint" -- "${code[@]}"
else
	echo "check:changed: no changed code to lint."
fi

"$BIN/tsc" --noEmit

if [[ ${#existing[@]} -gt 0 ]]; then
	"$BIN/vitest" related --run --passWithNoTests "${existing[@]}"
else
	echo "check:changed: no changed files, so no tests to run."
fi
