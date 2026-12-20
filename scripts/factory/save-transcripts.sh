#!/usr/bin/env bash
# Keeps a factory run's Claude Code transcripts, so the owner can read a run after it ends and retro
# can learn from it (docs/decisions/0034). The repository is public, and so are its artifacts: the
# transcripts are encrypted with age to the keys in transcripts.recipients, and never reach the disk
# or the log unencrypted.
# Run by .github/workflows/factory.yml after every run that started Claude Code, with:
#   OUT_FILE   where to write the encrypted tarball
set -euo pipefail

recipients="$(dirname "$0")/transcripts.recipients"

# Claude Code keeps a session's transcripts under <config dir>/projects/<project>/: the session's
# .jsonl, and its subagents' in a folder named after the session. The runner is new for each job, so
# every transcript there is this run's.
projects=""
for dir in "${CLAUDE_CONFIG_DIR:-}" "$HOME/.claude"; do
	if [ -n "$dir" ] && [ -n "$(find "$dir/projects" -name '*.jsonl' -print -quit 2>/dev/null)" ]; then
		projects="$dir/projects"
		break
	fi
done
if [ -z "$projects" ]; then
	# Names the folders that hold transcripts, if Claude Code moved them, without printing any.
	found="$(find "$HOME" -name '*.jsonl' -path '*/projects/*' -not -path '*/node_modules/*' \
		-exec dirname {} \; 2>/dev/null | sort -u | head -5 | tr '\n' ' ')"
	echo "::warning title=No transcripts::The run left no Claude Code transcripts in the usual place.${found:+ Found some in: $found}"
	exit 0
fi

echo "Keeping $(find "$projects" -name '*.jsonl' | wc -l | tr -d ' ') transcript file(s) from $projects"
mkdir -p "$(dirname "$OUT_FILE")"
tar -czf - -C "$projects" . | age --encrypt --recipients-file "$recipients" --output "$OUT_FILE"
