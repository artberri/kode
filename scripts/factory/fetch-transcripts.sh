#!/usr/bin/env bash
# Downloads the encrypted transcripts of recent factory runs and decrypts them, so a run can be read
# after it ends and retro can learn from it (docs/decisions/0034). Runs already fetched are skipped,
# so it is safe to run again. Artifacts expire after 90 days; what this fetched stays.
#
# Usage: scripts/factory/fetch-transcripts.sh [runs to look at, default 30]
# Needs gh, signed in, and age, run from the repository. Reads the private key from
# KODE_FACTORY_AGE_KEY, or ~/.config/age/kode-factory.key, and writes under
# KODE_FACTORY_TRANSCRIPTS, or ~/.local/share/kode/factory-transcripts:
#   runs/<run id>/              each run's transcripts as the runner kept them, subagents included
#   claude/projects/<project>/  every run's sessions, laid out as Claude Code keeps them, for retro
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

mkdir -p "$store/runs" "$store/claude/projects"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

fetched=0
for id in $(gh run list --workflow factory.yml --status completed --limit "$limit" \
	--json databaseId --jq '.[].databaseId'); do
	if [ -d "$store/runs/$id" ]; then
		continue
	fi
	# A run that did no work, ran before transcripts were kept or has expired has none.
	count="$(gh api "repos/{owner}/{repo}/actions/runs/$id/artifacts" \
		--jq '[.artifacts[] | select((.name | startswith("transcripts-")) and (.expired | not))] | length')"
	if [ "$count" -eq 0 ]; then
		continue
	fi
	gh run download "$id" --pattern 'transcripts-*' --dir "$tmp/$id"
	mkdir -p "$tmp/$id.out"
	# One artifact per attempt, each in a folder of its own.
	for file in "$tmp/$id"/*/*.tar.age; do
		age --decrypt --identity "$key" "$file" | tar -xzf - -C "$tmp/$id.out"
	done
	mv "$tmp/$id.out" "$store/runs/$id"
	# A session's transcript is named after its id, so runs don't overwrite each other's.
	for session in "$store/runs/$id"/*/*.jsonl; do
		if [ -e "$session" ]; then
			project="$(basename "$(dirname "$session")")"
			mkdir -p "$store/claude/projects/$project"
			cp "$session" "$store/claude/projects/$project/"
		fi
	done
	fetched=$((fetched + 1))
done

echo "Fetched $fetched run(s) into $store"
echo "For retro: CLAUDE_CONFIG_DIR=\"$store/claude\" and --cwd /home/runner/work/kode/kode"
