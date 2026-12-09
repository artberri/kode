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

mkdir -p .reylo
"$REYLO" migrate dev >/dev/null

for dir in src/*/infrastructure/queries; do
	[[ -d "$dir" ]] || continue
	"$REYLO" generate typescript "$dir" --out "$dir/index.ts" >/dev/null
done
