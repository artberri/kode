---
name: execute-plan
description: >-
    Execute an implementation plan written by `create-plan`, one phase at a time, with outside-in TDD and small
    commits, and archive it when the last phase is done. Handles boards (several numbered plans in one folder) by
    picking the next plan whose dependencies are done. Use whenever the user wants to execute, run, resume or continue
    a plan: `/execute-plan`, "execute the plan", "run the plan", "continue the plan", "work on the next phase", or when
    they point at a plan folder or file and ask to start implementing it. For creating a plan, use `create-plan`.
argument-hint: "[plan folder | plan file]"
model: sonnet
metadata:
    template-revision: "3"
---

# Execute a plan

Carries out a plan from `create-plan`, phase by phase. Each phase is an end-to-end increment: when it's done, `bun run qa` passes, and the plan's checkboxes and ✅ markers say so.

**The critical rule:** execute only the **current phase** per invocation. When it's done, stop and ask before starting the next. Each phase stays atomic and reviewable.

**Unattended runs:** when the system prompt says the run is unattended, follow [Unattended runs](#unattended-runs) wherever the steps below ask, pause or wait for the user.

Plans live in **`.agents/plans/`**, the plans folder. Completed plans are archived under its `done/` folder, which is never searched for an active plan.

## Step 1: Find the plan

**Ask only when the choice is unclear.** When the plan and its current phase follow from what the user gave, say which you picked and start step 2 in the same turn, without waiting for a confirmation. The skill's `model` applies only to the turn it was invoked in: once it stops to ask, the user's answer starts a new turn on the session's model, and the phase runs there.

| The user gave               | What to do                                                                                                                                                                                                                                                                                                  |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A folder with `board.md`    | **Board mode:** show the board's checklist. If exactly one unchecked plan has all its dependencies checked, execute it; if several do, propose the first and ask; if none does, say what blocks them and ask. When the user names a plan whose dependencies aren't done, warn and let them go ahead anyway. |
| A folder with `plan.md`     | Execute `plan.md`.                                                                                                                                                                                                                                                                                          |
| A path to a `.plan.md` file | Execute that plan. If its folder has a `board.md`, read it for context.                                                                                                                                                                                                                                     |
| A topic                     | List the plan folders (not `done/`). If one clearly matches, execute it; if several could, ask which.                                                                                                                                                                                                       |
| Nothing                     | List the plan folders (not `done/`). If there is only one, execute it; otherwise ask which.                                                                                                                                                                                                                 |

## Step 2: Find the current phase

The current phase is the **first** phase whose title doesn't end with ✅. Completed phases are never re-executed, amended or "cleaned up". If every phase is ✅ but the plan isn't archived yet, go to step 7.

The **Next step** section should agree. If it doesn't (it points at a phase already marked ✅), raise the inconsistency before going on.

Before starting the phase:

- **Open questions:** if **Open questions and risks** has `Open` items that affect this phase, list them and ask whether to resolve them now, defer them, or go ahead.
- **Phase metadata:** a `> Skills:` line names skills to load first. A `> Design:` line links the design for this phase: read it with the tools available before building UI.

## Step 3: Set up the branch

Changes reach `main` through pull requests, one per phase, squash-merged by the user ([0010](../../../docs/decisions/0010-deploy-through-pull-requests.md)). Work is tracked in GitHub issues, and a plan may name its issue in its **Issue:** line. Check the branch (`git branch --show-current`):

- **`main`:** run `git fetch origin` and start the phase's branch from `origin/main`: `git switch -c <type>/<plan-name>-phase-<n> origin/main`, with `<type>` the Conventional Commits type most of the phase is (`feat`, `fix`, `refactor`…), and `<plan-name>` the folder of a `plan.md`, or a board plan's file name without its number and `.plan.md` (`01-qr-designer.plan.md` gives `refactor/qr-designer-phase-1`). The factory finds a phase's open pull request by this name, so a run never starts a phase twice.
- **This phase's branch:** you're resuming (see Edge cases).
- **Any other branch,** such as an earlier phase's whose pull request hasn't merged yet: stop and ask. A phase that needs an unmerged one waits for its merge, or branches from it if the user agrees.

Uncommitted changes that belong to this plan mean you're resuming; any others, ask about before starting. Never switch branches mid-phase.

This skill only commits. Pushing is `deliver`'s job: it rebases onto `origin/main`, runs `bun run qa`, pushes the branch, opens the pull request, reviews it and watches its checks.

## Step 4: Execute the phase

Work through the phase's **TDD checklist** and **To-do** top to bottom, outside in, in baby steps:

1. For each behaviour change, bug fix or new feature step: write the failing test first, run it with `bun run test <file>`, and check it fails for the right reason. Write the minimum code to pass it, then refactor with the tests green. The kinds of test, in the order outside-in reaches them (details in `AGENTS.md`, Testing):
    - **Acceptance:** `<use-case>.acceptance.test.ts` in `application/__tests__/`, driving the use case through its input with the in-memory fakes from the slice's `infrastructure/__testing__/`.
    - **Component:** `<component>.test.tsx` in the component's `__tests__/`, with Testing Library in `happy-dom`, querying by role and label.
    - **Unit:** `<name>.test.ts` in the piece's `__tests__/`, only where it deserves its own test; pure code only.
    - **Integration:** `<name>.integration.test.ts`, code against real infrastructure run locally (a local D1 from `startLocalD1()`, the file system).
    - **Contract:** `<name>.contract.test.ts`, when a port gets a real adapter: one shared suite that both the fake and the real adapter run.
2. Some to-dos need an extra step:
    - **`wrangler.jsonc` changes:** run `bun run cf-typegen` and commit the regenerated `cloudflare-env.d.ts` in the same commit.
    - **Caching, middleware, headers or bindings:** verify on `bun run preview` (the real Worker on `workerd`), not only `bun run dev`. See [FOOTGUNS.md](../../../docs/FOOTGUNS.md).
    - **A page loads something new** (a script, style, font, image, connection or another origin), or serves user content: update the Content Security Policy in `next.config.ts` in the same commit. See [SECURITY_HEADERS.md](../../../docs/SECURITY_HEADERS.md).
    - **A new or replaced font, image or drawing:** add its row to [`ASSETS.md`](../../../ASSETS.md) in the same commit, and read its font rules before touching a font.
    - **New dependencies:** add them with `bun add` (or `bun add -d`) and commit `bun.lock` with them.
    - **Shared UI or tokens** (`src/shared/ui`, the `@theme` in `globals.css`): change `design-system/` in the same commit wherever the code ends up different (`tokens.json`, the component's `README.md` and `preview.html`, `entry.ts` for a new component), as `AGENTS.md`, Design, says. The artifact itself is published after the merge, with `sync-design-system`.
    - **An encoder for a standard format:** write the failing tests for the format's edge-case rules first, before the feature's own happy path, and read [SCANNER_COMPATIBILITY.md](../../../docs/SCANNER_COMPATIBILITY.md) before choosing a payload shape.
    - **An architectural decision:** write its record in [docs/decisions/](../../../docs/decisions/README.md), numbered after the last one in the folder as you write it (a plan names it by topic), with the sections that README lists, and add it to its list. Mark it `Proposed`, never `Accepted`: only the project owner accepts a record, and a phase that depends on the decision stops until they have.
    - **Anything that records a visit, click or scan:** record only the fields in [STATS_PRIVACY.md](../../../docs/STATS_PRIVACY.md) and set no cookie on any `kode.eus` response; check the response headers on `bun run preview`.
    - **A change to how the UI looks** (a component's style, a layout, what shows on the page): build and commit it without stopping, and note the pages and states it touches; the user checks it at the end of the phase (step 6), so the phase runs in one go.
3. Commit **small, stable units**: one atomic change per commit, not one commit per phase.
4. Don't silently expand scope. If you find something the phase doesn't cover, raise it with the user instead of tacking it on.

**Work through the phase.** Stop mid-phase only for what step 4 says to raise, or for a decision the plan doesn't settle; the phase's end (step 6) is the regular check-in.

## Step 5: Before each commit

The `pre-commit` hook formats the staged files and `commit-msg` runs commitlint, so neither needs running by hand.

- [ ] Run `bun run check:changed`: it lints the files that differ from `HEAD`, type-checks the project and runs only the tests related to those files, or every test when copy, a migration, a query or their generator config changed. Pass file paths to check only those (`bun run check:changed <files>`), when the working tree holds work that won't go in this commit. The whole suite runs once, in `deliver`.
- [ ] Update the plan file:
    - Tick the to-dos and TDD items this commit completes.
    - For each **Behaviour** rule a test in this commit proves, fill in its _proved by:_ with the test file and name.
    - Mark the phase title with ✅ only when every item in the phase is ticked.
    - Update **Next step** when you cross a to-do boundary or finish the phase.
- [ ] Commit the plan file together with the code: progress and code travel together.

Commit with the `commit` skill if it's available.

Messages follow Conventional Commits, enforced by commitlint: `<type>(<scope>): <imperative summary>`, with body lines of 100 characters or fewer. No issue numbers in the subject. When the plan has an **Issue:** line, the commit that closes its last phase ends its body with `Closes #<number>`, so GitHub closes the issue once the phase's pull request merges; a board's epic stays open for the user to close.

If a check or test fails, fix it before committing; don't mark anything done until the phase's **Verify** items pass.

## Step 6: End of the phase: stop

When the phase title has its ✅:

1. Summarise the phase: the commits, the files touched, and any deviation from the plan.
2. Raise anything surprising: tests you had to rework, scope the plan didn't foresee, follow-ups for later phases. A follow-up the user agrees to defer goes in the plan's **Open questions and risks** as `Deferred`.
3. **If the phase changed how the UI looks,** list the pages and states it touches and ask whether the user wants screenshots or will check it by hand. For screenshots, render them on `bun run dev` at a phone and a desktop width with the `run-app` skill, check that they fit the layout, and give them the run's review page. Either way, wait for their OK before suggesting `/deliver`: tests can't see a wrap or a misleading icon, and once it merges, `sync-design-system` publishes it to the design-system artifact. Fixes they ask for go in new commits on the phase's branch.
4. If this was the plan's last phase, go to step 7. Otherwise suggest `/deliver` to open the phase's pull request, and **ask whether to start the next phase**; don't continue on your own. Suggest starting it with `/execute-plan <plan folder>` rather than a plain "yes", so it runs on the skill's model; if the user just agrees, go back to step 2.

## Step 7: End of the plan: archive

When every phase of the plan is ✅:

- **Single plan:** in the same commit that closes the last phase, move the plan's folder into `done/`, prefixed with today's date:

    ```sh
    git mv .agents/plans/<name> .agents/plans/done/$(date +%Y-%m-%d)-<name>
    ```

- **Board, other plans still open:** in the same commit that closes the last phase, tick this plan on `board.md` in place, appending the last phase's branch: `1. [x] ... | <branch>`. A commit's sha won't do: the squash merge gives it a new one on `main`. Don't archive the folder yet. Show the updated board and suggest the next plan whose dependencies are done, ideally in a fresh session.
- **Board, this was the last plan:** tick it the same way, then move the whole board folder into `done/`, prefixed with today's date, in that same commit.

Use `git mv`, never `mv` or `rm`, so history records a rename. Run it after the phase's other commits: it stages the rename at once, so any commit made before the closing one would carry it. Then tell the user the plan is complete and where it was archived, and suggest `/deliver`.

A completed plan found unarchived (every phase ✅, or every board item ticked) gets archived in a commit of its own.

## Edge cases

- **Plan not found:** list what's in the plans folder and ask.
- **Resuming mid-phase:** you're on the phase's branch, or on `main`, with uncommitted changes that belong to the current phase. On `main`, start the phase's branch as step 3 says, carrying them along. Don't stash or discard anything: read the plan, work out which to-do you were on, and continue. Ask if unsure.
- **Several phases in one go:** confirm explicitly first. Even then, commit and ✅ each phase on its own.
- **The plan no longer matches the code** (someone already made a change): don't redo the work blindly. Raise the mismatch and ask how to reconcile it before editing anything.

## Unattended runs

The `factory` workflow runs a plan marked `**Autopilot:** on`, by its own line or its board's, with nobody in the session ([0014](../../../docs/decisions/0014-unattended-plan-execution.md), [0029](../../../docs/decisions/0029-autopilot-per-plan.md)), and its system prompt says the run is unattended. The steps above still apply; these rules replace each point where they ask, pause or wait for the user. The pull request is where the user answers: [deliver](../deliver/SKILL.md), Unattended runs, sets its draft state, labels and body sections.

- **One phase, then stop.** Take the current phase of the plan the prompt names, without proposing or confirming it. Skip the check-ins of large phases. The end of the phase is the end of the run: finish with `deliver`, and leave the next phase to the next run.
- **Branch:** a fresh run starts on `main` and branches as step 3 says. A run resumed by `@claude` starts on the pull request's branch: see Resuming below. On any other branch, stop with a question.
- **Small choices:** decide them yourself (a name, a file's place, a test's shape, a default the plan leaves open) and list each under **Decisions taken**, with its reason in one line.
- **Questions:** stop with a **question pull request** for a call the plan doesn't settle and a wrong guess would be costly to undo: scope, a contract, the plan no longer matching the code, a dependency not done, a check you can't make pass. An `Open` question in the plan that affects the phase is asked the same way, before any code. Commit what's stable, plan file included, then run `deliver` with the questions, numbered, each with your recommendation.
- **Sign-off:** a phase that needs the user to look still runs to the end, then ends in a draft labelled `needs-input`, listing what to check under **What to check**. That covers a phase with a `> Sign-off:` line, a change to how the UI looks (the pages and widths to look at, in place of the screenshot), a `Proposed` decision record (accepting it; the phases that depend on it wait).
- **Out of scope:** a gap the phase doesn't cover becomes a question when it blocks the phase, and a line under **Follow-ups** otherwise. Leave the plan's **Open questions and risks** to the user.
- **Checks you can't run:** tick a **Verify** item only after you have seen it pass. One you couldn't run (a denied command, a missing tool) stays unticked and goes under **What to check**, with the reason.
- **The last phase** archives the plan or ticks the board as step 7 says, in the same commit.

### Resuming on a pull request

An `@claude` comment on a factory pull request resumes the run on its branch.

1. Read the pull request's body and every comment after the last run's (`gh pr view <number> --comments`): they hold the answers, or new instructions to follow.
2. Remove the `needs-input` label: `gh pr edit <number> --remove-label needs-input`.
3. Record each answer to an `Open` question in the plan as `Resolved`, with the answer.
4. Carry on from the first unticked item of the plan file, under the rules above.
5. Finish with `deliver`, however small the change: it marks the answered questions in the body and adds **Decisions taken**, reviews the change, requests the owner's review, and marks the pull request ready when nothing is left to ask or check, or puts `needs-input` back with the new questions.
