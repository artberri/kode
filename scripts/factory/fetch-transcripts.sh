#!/usr/bin/env bash
# Downloads the encrypted transcripts of recent factory runs and decrypts them, so a run can be read
# after it ends and retro can learn from it (docs/decisions/0034). Artifacts already fetched are
# skipped, so it is safe to run again. Artifacts expire after 90 days; what this fetched stays.
#
# Usage: scripts/factory/fetch-transcripts.sh [runs to look at, default 30]
# Needs gh, signed in, and age, run from the repository. Reads the private key from
# KODE_FACTORY_AGE_KEY, or ~/.config/age/kode-factory.key, and writes under
# KODE_FACTORY_TRANSCRIPTS, or ~/.local/share/kode/factory-transcripts:
#   runs/<run id>/              each run's transcripts as the runner kept them, subagents included
#   claude/projects/<project>/  every run's sessions, laid out as Claude Code keeps them, for retro
#   fetched/<artifact>          a marker for each artifact already fetched, one per run attempt
set -euo pipefail

limit="${1:-30}"
key="${KODE_FACTORY_AGE_KEY:-$HOME/.config/age/kode-factory.key}"
store="${KODE_FACTORY_TRANSCRIPTS:-$HOME/.local/share/kode/factory-transcripts}"

for cmd in gh age tar; do
	if ! command -v "$cmd" >/dev/null; then
		echo "fetch-transcripts needs $cmd" >&2
		exit 1
	fi
done
if [ ! -r "$key" ]; then
	echo "No age key to read at $key: set KODE_FACTORY_AGE_KEY" >&2
	exit 1
fi

mkdir -p "$store/runs" "$store/claude/projects" "$store/fetched"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

fetched=0
for id in $(gh run list --workflow factory.yml --status completed --limit "$limit" \
	--json databaseId --jq '.[].databaseId'); do
	# One artifact per attempt. A run that did no work, ran before transcripts were kept or has
	# expired has none.
	names="$(gh api "repos/{owner}/{repo}/actions/runs/$id/artifacts" \
		--jq '.artifacts[] | select((.name | startswith("transcripts-")) and (.expired | not)) | .name')"
	for name in $names; do
		if [ -e "$store/fetched/$name" ]; then
			continue
		fi
		gh run download "$id" --name "$name" --dir "$tmp/$name"
		mkdir -p "$tmp/$name.out"
		for file in "$tmp/$name"/*.tar.age; do
			age --decrypt --identity "$key" "$file" | tar -xzf - -C "$tmp/$name.out"
		done
		mkdir -p "$store/runs/$id"
		cp -R "$tmp/$name.out/." "$store/runs/$id/"
		# Each project folder whole, subagents and tool results included. Sessions are named after
		# their ids, so runs and attempts don't overwrite each other's.
		for project in "$tmp/$name.out"/*/; do
			if [ -d "$project" ]; then
				mkdir -p "$store/claude/projects/$(basename "$project")"
				cp -R "$project." "$store/claude/projects/$(basename "$project")/"
			fi
		done
		# Last, so an interrupted fetch tries this artifact again.
		touch "$store/fetched/$name"
		fetched=$((fetched + 1))
	done
done

echo "Fetched $fetched artifact(s) into $store"
echo "For retro: CLAUDE_CONFIG_DIR=\"$store/claude\" and --cwd /home/runner/work/kode/kode"
