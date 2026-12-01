# 0014: Run autopilot plans unattended in GitHub Actions

**Status:** Proposed

## Context

Plans written by `create-plan` are carried out by `execute-plan` one phase at a time, each phase ending in a pull request that `deliver` opens, reviews with OCR and watches, and that the maintainer squash-merges ([0010](0010-deploy-through-pull-requests.md)). Every step between writing the plan and merging needs a session open on the maintainer's machine, even when a phase raises no question. The maintainer has a Claude subscription, and `anthropics/claude-code-action` can run Claude Code in GitHub Actions on that subscription's OAuth token (`claude setup-token`), answering `@claude` comments from users with write access. Claude Code exposes its usage against the 5-hour and 7-day limits only to the status line, which isn't documented for non-interactive runs.

## Decision

- **Opt-in per plan:** only a plan or board with an `**Autopilot:** on` line runs unattended; a board's marker covers its plans. Every other plan stays manual.
- **GitHub Actions with the OAuth token:** a `factory` workflow runs Claude Code through `claude-code-action`, authenticated with the `CLAUDE_CODE_OAUTH_TOKEN` secret, so runs use the subscription's limits and there is no separate API bill. The first run starts by hand (`workflow_dispatch`).
- **One phase per run:** a run carries out one phase with `execute-plan`, on the branch it names, and ends with `deliver`: a pull request labelled `factory`, reviewed by OCR, whose body lists the choices the agent made on its own under "Decisions taken".
- **Questions as draft pull requests:** a run that can't go on without the maintainer pushes what it has, opens a draft pull request labelled `needs-input` with numbered questions, and stops. A phase that needs the maintainer to look (a change to how the UI looks, a `Proposed` decision record, the design-system artifact) ends the same way, listing what to check. An `@claude` comment from someone with write access continues on the same branch.
- **The merge chain is picked by a script:** merging a pull request labelled `factory` runs a deterministic, tested script over `.agents/plans/` that names the next ready phase, or the next board plan whose dependencies are done, or why nothing is ready; the model doesn't choose. A phase with an `Open` question affecting it, or whose branch already has an open pull request, doesn't start.
- **One run at a time:** the workflow's single, non-cancelling `concurrency` group holds one running and one pending run; a pending run replaced by a newer one comments to ask for `@claude` again.
- **The stop rule:** a run stops at 60 minutes or its turn cap. A run that stops for any reason (timeout, turn cap, usage limit, expired token, failure) leaves its commits on a draft pull request labelled `needs-input` that says why, and starts nothing after it.
- **The maintainer merges every pull request,** as 0010 says. Runs never merge, never turn on auto-merge and never push to `main`; the ruleset, the `pre-push` hook and `guard-main` stay the guards.
- **Unattended rules live in this repository's copies** of `execute-plan`, `deliver` and `create-plan`, in Unattended sections that apply only when the run's system prompt says it is unattended.
- **No stop at 90% of the usage limits for now:** the numbers reach only the status line, so a run can't read them reliably. The stop rule covers a run cut short by a limit; revisit when Claude Code exposes them to non-interactive runs.

## Alternatives considered

- **Keep every phase in a local session.** Nothing new to trust or maintain, but a phase that raises no question still waits for the maintainer to start it and to answer `deliver`'s prompts.
- **Cloud sessions or scheduled cloud agents.** No workflow to maintain, but nothing starts them on a merge, and the run's state lives outside the repository. They stay a manual way to finish a stuck pull request.
- **An Anthropic API key.** Simpler to rotate and not tied to a person, but billed per token on top of the subscription.
- **Let the model pick the next phase.** No script to write, but the choice would be harder to predict and impossible to test, and a wrong pick starts the wrong work unattended.
- **Run independent plans in parallel.** Faster, but concurrent runs would conflict on `board.md` and on the plan files they tick.

## Consequences

- Phases without questions go from plan to reviewed pull request without a session; the maintainer's work is planning, answering `needs-input` pull requests and merging.
- Plans meant for autopilot must leave no `Open` question behind, so `create-plan` resolves them before writing one.
- Runs spend the subscription's usage, shared with the maintainer's own sessions, and a run can be cut short by a limit; it then waits as a draft pull request.
- The OAuth token is tied to the maintainer and expires; an expired or revoked token fails every run at login until it is rotated.
- The repository is public, so the workflow handles text from users: it answers only users with write access, lists no bots, and passes comment bodies and pull request fields through `env`, never into a script.
- The skills now differ further from their artberri/skills templates; a refresh with `adapt-skill` must keep the Unattended sections.
- Changes to the workflow take effect only once merged into `main`, so each one is checked by hand after its merge.
- This holds while one run at a time keeps up with the plans; parallel runs need a way to share the board first.
