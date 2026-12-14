---
name: sync-design-system
description: >-
    Publish the design-system artifact from the repo: build it, send only the files that differ from what the
    artifact serves, then its index. Use after a pull request that touches `src/shared/ui`, the `@theme` in
    `globals.css` or `design-system/` merges into `main`, or when the user asks to sync or publish the design
    system.
---

# Sync the design system

The design-system artifact is built from the repo ([0032](../../../docs/decisions/0032-design-system-from-code.md)): `src/shared/ui` gives its bundle, `design-system/` its hand-written files, `src/app/fonts/` its fonts. Its page is read-only (`"editing": "code"` in its index), so a run of this skill is the only way it changes. Its link is in `AGENTS.md`, Design.

Done is a **read-back** that matches the build, and a second run that finds nothing to send.

## 1. Start from `main`

The artifact shows what is live, so publish from `main` after the merge: `git switch main && git pull --ff-only`, with a clean working tree. From any other branch, publish only with the user's go-ahead for this run, and say so in the index's `lastChange` note.

## 2. Build

`bun run design-system:build` writes `.design-system/`, which stands for the artifact's `project/` folder. If it fails, stop and report the error: a half-built folder publishes a broken artifact.

## 3. Compare

`list_files` on the artifact gives every file with its `sha256`, and the artifact's `version`: keep the version for step 6. The version can move with no file changed (opening the page saves it), so only the comparison below says whether anything changed.

- **Send** each file under `.design-system/` whose `shasum -a 256` differs from the artifact's `project/<path>`, or that the artifact doesn't have.
- **Remove** each `project/…` file the build doesn't write, except `project/design-system.json`, the index. A file marked `of_type` belongs to the artifact's type: leave it.

With nothing to send or remove, stop here and report that the artifact is up to date: no publish, not even the index.

## 4. Read what you send

`publish_files` sends only files Claude has read. Read in full each hand-written file on the send list: `README.md`, `tokens.json`, `assets/…`, the fonts' OFL texts and `components/<Component>/README.md` and `preview.html`. The generated files (`components/bundle.js`, `bundle.css`, `index.d.ts`, `components/lib/…`, the `.woff2` fonts) come from reviewed code, and the build suite checks them.

## 5. The index, last

Read `project/design-system.json` with `read_file` after every other read, so you edit the current one. Write a copy to the scratchpad with every key kept, and set:

- `"editing": "code"`, which keeps the page read-only.
- `libraries`: `react` and `react-dom`, each with its `version` set to `node -p "require('react/package.json').version"`, the React the build bundled, its `global` (`React`, `ReactDOM`) and its `file` (`components/lib/react.js`, `components/lib/react-dom.js`).
- `lastChange`: `by` is `git config user.name`, `at` the current time in ISO 8601, `via` "Claude Code", and `note` the merged pull request's title and number.

## 6. Publish once

One `publish_files` call: the artifact's `slug`, `base_version` from step 3, `mode: "patch"`, each file to send with `as` set to `project/<path>` and `path` to its absolute path under `.design-system/`, the index copy as `project/design-system.json`, and the remove list in `remove`. If it reports a conflict, the artifact moved since step 3: start again from step 3.

## 7. Read back

`list_files` again: each file you sent has the build's `sha256`, each removed file is gone, and `read_file` on the index shows `"editing": "code"`, the React version and your `lastChange`. Report the new version, the files sent and removed, and the artifact's link.
