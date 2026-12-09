#!/usr/bin/env bash
# Generates each slice's typed queries (docs/decisions/0028-reylo-d1.md): builds the dev database
# Reylo types against from reylo/migrations, then writes the .sql files of every
# src/<slice>/infrastructure/queries/ folder into its own index.ts, so no generated module
# crosses a slice. The modules are gitignored; every script that needs them runs this first.
#
# Usage: scripts/generate-queries.sh   (or: bun run queries)
set -euo pipefail

cd "$(dirname "$0")/.."

REYLO="node_modules/.bin/reylo"

# quietly <command...>: runs the command, and prints what it said only when it fails, since Reylo
# reports some errors on stdout.
quietly() {
	local output
	if ! output="$("$@" 2>&1)"; then
		printf '%s\n' "$output" >&2
		return 1
	fi
}

mkdir -p .reylo
# `migrate dev` rewinds a migration edited since it ran, but refuses to run when CI is set; CI
# starts from a fresh checkout with no dev database, so `migrate deploy` builds it there instead.
if [[ -n "${CI:-}" ]]; then
	quietly "$REYLO" migrate deploy
else
	quietly "$REYLO" migrate dev
fi

for dir in src/*/infrastructure/queries; do
	[[ -d "$dir" ]] || continue
	quietly "$REYLO" generate typescript "$dir" --out "$dir/index.ts"
done
