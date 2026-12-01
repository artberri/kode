#!/usr/bin/env bash
# Gets a git worktree of this project ready to run: copies the gitignored
# files that .worktreeinclude lists from the main checkout, installs the
# pinned toolchain and the dependencies the way CI does, and runs the steps
# that follow the install. Run it again whenever you like: it reinstalls only
# when a lockfile or a toolchain pin changed since its last run here.
#
# Usage: <script> [--force] [<worktree>]
#   <worktree>  the worktree to set up; defaults to the one you are in
#   --force     reinstall even when nothing changed
#
# It prints nothing on stdout, so a hook can call it and print the path.
# Written by the setup-worktree skill: run that skill again to refresh it.
set -euo pipefail

log() { printf 'worktree-setup: %s\n' "$*" >&2; }
die() {
	log "error: $*"
	exit 1
}

# --- Project steps ------------------------------------------------------
# Each function runs from the worktree's root.

# The files whose change means a reinstall: the lockfile, the manifest (its
# trustedDependencies, ignoreScripts and prepare script change what the
# install does) and the toolchain pins.
INSTALL_INPUTS="bun.lock package.json .prototools"

# Whether the dependencies are there at all, so a worktree whose install
# folder was deleted gets a new install.
deps_present() { [ -d node_modules ]; }

# Installs the Node, Bun and OpenTofu versions pinned in .prototools, as CI's
# moonrepo/setup-toolchain step does. OpenTofu comes from a third-party plugin,
# which proto loads only from a trusted file, and every worktree is a new path:
# trust this worktree's .prototools (the file only, not the folder), as CI does.
install_toolchain() {
	command -v proto >/dev/null 2>&1 ||
		die "proto not found: install it (https://moonrepo.dev/proto), then run this again"
	proto trust .prototools
	proto install
}

# Installs the dependencies exactly as CI does (.github/workflows/ci.yml).
# The install runs the prepare script, which points core.hooksPath at
# .githooks.
install_deps() { bun install --frozen-lockfile; }

# Nothing else: lint, typecheck and qa run `next typegen` themselves, and
# cloudflare-env.d.ts is committed.
after_install() { :; }
# --- End of project steps -----------------------------------------------

force=0
target=""
while [ $# -gt 0 ]; do
	case "$1" in
	--force) force=1 ;;
	-h | --help)
		sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'
		exit 0
		;;
	-*) die "unknown option: $1" ;;
	*) target="$1" ;;
	esac
	shift
done

wt="$(git -C "${target:-.}" rev-parse --show-toplevel 2>/dev/null)" ||
	die "not inside a git worktree: ${target:-.}"
cd "$wt"
# The main checkout is the first entry git lists; in it, the git folder and
# the shared one are the same.
main="$(git worktree list --porcelain | sed -n '1s/^worktree //p')"
git_dir="$(git rev-parse --path-format=absolute --git-dir)"
common_dir="$(git rev-parse --path-format=absolute --git-common-dir)"

# Copies each file that .worktreeinclude matches and git ignores from the
# main checkout, unless the worktree already has it: Claude Code copies them
# for the worktrees it creates, but plain `git worktree add` doesn't.
copy_local_files() {
	local include f
	[ "$git_dir" != "$common_dir" ] || return 0
	include="$wt/.worktreeinclude"
	[ -f "$include" ] || include="$main/.worktreeinclude"
	[ -f "$include" ] || return 0
	while IFS= read -r -d '' f; do
		[ -e "$wt/$f" ] && continue
		mkdir -p "$wt/$(dirname "$f")"
		cp -p "$main/$f" "$wt/$f"
		log "copied $f from the main checkout"
	done < <(git -C "$main" ls-files -z --others --ignored --exclude-from="$include" |
		git -C "$main" check-ignore -z --stdin || true)
}

# Prints one hash per install input that exists.
fingerprint() {
	local f
	for f in $INSTALL_INPUTS; do
		if [ -f "$f" ]; then
			printf '%s %s\n' "$(git hash-object -- "$f")" "$f"
		fi
	done
}

copy_local_files

# The stamp lives in this worktree's own git folder, so it goes when the
# worktree is removed and never shows up as a change.
stamp="$git_dir/worktree-setup.stamp"
current="$(fingerprint)"
if [ "$force" = 0 ] && deps_present && [ -f "$stamp" ] && [ "$(cat "$stamp")" = "$current" ]; then
	log "dependencies already match the lockfile; nothing to install"
else
	{
		install_toolchain
		install_deps
		after_install
	} >&2
	printf '%s\n' "$current" >"$stamp"
	log "installed dependencies"
fi
log "ready: $wt"
