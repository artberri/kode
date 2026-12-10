---
name: create-plan
description: >-
    Create a phased implementation plan for a feature, refactor, migration or bug fix, in the project's plans folder,
    for `execute-plan` to carry out. Use whenever the user wants to plan, design or scope out work before writing code:
    `/create-plan`, "create a plan", "draft a plan", "plan out this task", "let's plan this", "write an implementation
    plan", or a non-trivial change they ask how to break down. Also revises an existing plan ("update this plan",
    `/create-plan revise <folder>`) and audits one against the code ("audit this plan", "review the plan", "poke holes
    in this plan", `/create-plan audit <folder>`). Small, single-phase or decision-free work gets a suggestion to
    execute directly instead. For executing a plan, use `execute-plan`.
argument-hint: "[what to plan | #issue | plan folder | revise <plan folder> | audit <plan folder>]"
metadata:
    template-revision: "4"
---

# Create a plan

Produces a plan that a later session, or this one, carries out with `execute-plan`. A plan is a sequence of phases; each phase is an end-to-end increment that is independently shippable and small enough to review in one sitting.

**Don't write anything to disk until the user has agreed** on the task, the contracts and the phase breakdown. The plan is the artifact; the conversation before it is where the thinking happens. And not every plan needs a file: step 4 checks that.

Plans live in **`.agents/plans/`**, the plans folder. Completed plans are archived under its `done/` folder by `execute-plan`.

## Plan folders

Every plan is a folder named in kebab-case, with no date: a date is added only when the plan is archived.

**Single plan** (one task):

```
.agents/plans/<kebab-name>/
├── brief.md    # the brief, written from the conversation in step 5; read-only once written
├── plan.md     # the plan
└── ...         # other assets: screenshots, reference material, notes
```

**Board** (work too large for one plan: several plans, carried out in order):

```
.agents/plans/<kebab-epic-name>/
├── brief.md
├── board.md                  # order, dependencies and progress of the plans
├── 01-<kebab-desc>.plan.md   # one plan per part, numbered in execution order
└── ...
```

The formats are in [references/plan-template.md](references/plan-template.md), [references/board-template.md](references/board-template.md) and [references/brief-template.md](references/brief-template.md).

## Input

- **Text after the command:** that text is the brief. Go to step 1.
- **An issue number** (`#12`) or its link: the issue is the brief. Read it as in step 1, item 4, then go to step 1.
- **Nothing:** ask the user what they want to plan, then go to step 1 with their answer as the brief.
- **A plan folder that already has `plan.md` or `.plan.md` files**, or `revise <folder>`: this is a revision. Follow [references/revision-guide.md](references/revision-guide.md) instead of the steps below.
- **`audit <folder>`**, or a request to audit, review or stress-test an existing plan: follow [references/audit-guide.md](references/audit-guide.md) instead of the steps below.
- **An existing plan for the same task**, found while exploring: don't create a duplicate. Point the user at it and ask whether to revise it or start fresh.

## Step 1: Capture the task

The brief is the spec, together with the docs it points to. MVP work is tracked in GitHub issues: one epic per area, with its tasks as sub-issues under the `MVP` milestone. A brief may also be free text, with no issue behind it. **Grill** the user on anything in it you don't understand or that leaves the work open: what it's for, who uses it, what's in and out of scope, what "done" looks like. Ask until you could explain the work back without guessing. For details with an obvious answer, propose a default and let them correct it instead.

1. **The task:** 1-3 sentences on what to build, fix or change. Confirm your understanding back.

2. **The contracts involved:** the observable surfaces the change affects. If the user doesn't name them, propose a list:
    - Use cases and their ports (input and output), and the slice they live in
    - Pages and routes under `src/app/`, with their metadata and SEO, and their slugs in the page-name list and the reserved words ([URLS.md](../../../docs/URLS.md))
    - Shared UI components and design tokens, mirrored in the design-system artifact
    - The redirect path: `/k/<code>` and `/q/<code>`, the lookup it reads, its status codes, and the page shown for a paused or blocked link
    - Hosts and sessions: what `kode.eus` and `app.kode.eus` each serve, and the session cookie, host-only on `app.kode.eus` and never set on a public page
    - Stored data: D1 schemas and migrations, the KV entries the redirect reads, and R2 object keys
    - Stats events: the fields one hit records ([STATS_PRIVACY.md](../../../docs/STATS_PRIVACY.md)) and the daily totals the dashboard reads
    - Headers: the Content Security Policy and the other response headers, per page
    - Cloudflare configuration and bindings: `wrangler.jsonc`, `open-next.config.ts` and the generated `cloudflare-env.d.ts`
    - Generated outputs users keep: downloaded QR codes (PNG, SVG, WebP) and the content scanners read; a printed code can't be changed, so a dynamic code's URL format is fixed for good
    - Test suites: the acceptance test of each use case, and the unit and component tests inside the slice

3. **What must be true when it's done:** the behaviour the work delivers, as rules a test can check: who can do what, what happens on each outcome, which edge cases are refused and how. Draft them from the brief and the answers to the grilling rather than asking the user to write them. Contracts say what the surface looks like; these rules say what it does, and they are what the plan's tests prove.

    When the work writes a standard format (an E.164 number, a vCard, an iCalendar event, a `mailto:`, `geo:` or `WIFI:` payload), name the format and turn its edge cases into rules: the characters it escapes, empty and optional fields, length limits, precision, non-ASCII text. Check them against [SCANNER_COMPATIBILITY.md](../../../docs/SCANNER_COMPATIBILITY.md) too, since scanners don't always follow the format. Each edge case is a rule a test proves, so review stops finding them after the feature commit.

4. **The issue, if any.** Optional: free-text work has none. Read it with `gh issue view <number> --comments`; its body names its epic ("Part of #N"), so read that too, for the area's context. Issue bodies are short: the behaviour rules come from the docs they link and from the grilling, as above. Record the issue and its epic in the brief's Sources and the plan's **Issue** line; the commit that finishes the plan ends its body with `Closes #<number>`. Two or more issues make this a board.

## Step 2: Research before drafting

Read what the task will touch; without it the plan is generic and the phases won't match reality.

- The project's `AGENTS.md` / `CLAUDE.md`, and the docs they point to, for architecture and conventions.
- For links, bio pages, accounts or stats, the MVP docs: [MVP.md](../../../docs/MVP.md) for scope and what counts as done, [ARCHITECTURE.md](../../../docs/ARCHITECTURE.md) for the proposed design, its open decisions and where the code is today, [URLS.md](../../../docs/URLS.md) for the URL map, usernames, reserved words and page names, [STATS_PRIVACY.md](../../../docs/STATS_PRIVACY.md) before anything that records a visit, and [ROADMAP.md](../../../docs/ROADMAP.md) to tell MVP work from later phases. Check [FOLLOW_UPS.md](../../../docs/FOLLOW_UPS.md) so the plan doesn't rebuild something deferred there.
- The decision records in [docs/decisions/](../../../docs/decisions/README.md) that cover the area. When the plan takes an architectural decision, a phase writes its record there and adds it to the README's list. The plan names a record it will write by its topic (`the jobs Worker record`, `docs/decisions/<next number>-jobs-worker.md`), never by number: another plan, the user or an agent can write a record first, so the number is taken only when the phase writes it.
- For UI work, the Claude Design artifacts listed in `AGENTS.md`, Design: link the approved artboard in each UI phase's `> Design:` line, and name the design-system components and tokens the phase builds.
- The material the brief links: reference sites, documentation, screenshots. If a source can't be read with the tools available, ask the user to paste it. Check the existing code against the brief: a mismatch there is a decision for the user before the plan is written, not a bug to discover in phase two.
- The glossary: `docs/GLOSSARY.md`, and the slice glossaries it links to, so the plan speaks the agreed names. It holds the domain's concepts only, not every field, label or word the app shows. Code is in English and the site in Basque, so each entry pairs the code identifier with the concept's Basque name when people see it, and gives `Basque: none` when they don't (`AGENTS.md`). If it doesn't exist yet, the first plan that agrees on a term starts it there.
- The code: trace the key files and note their paths for **Context**.

**Verify every symbol you quote against the current code.** Naming a field, method, dependency or literal that doesn't exist is the most common plan defect, and an expensive one, because execution follows the plan literally. Before writing a line into the plan:

- Open the file and copy the real identifier rather than the one you expect.
- Name the exact package each import comes from.
- For a type or contract change, list the whole ripple: every schema, generated file, consumer and wiring point. A plan that changes one schema and stops fails in phase two.
- If the plan claims something is already done or wired, link the code that does it.

Surface gaps before drafting, in one message: vague scope, no clear "done", or sources that contradict each other. What stays unresolved goes in the plan's **Open questions and risks**.

## Step 3: Propose the phases

Walk the user through the proposed phases before writing anything. Each phase is an **end-to-end increment**:

- It includes everything needed to ship that increment (schema, logic, test, wiring), not the schema in one phase and its handler in another.
- It's independently committable and pushable: tests pass, the build is green, and the code makes sense on its own.
- It touches about 15 files at most, so review stays manageable. Going over is fine when the files are tightly coupled (one type change rippling through its consumers); say why in the phase description.
- It has a single responsibility: a phase that emits something and also handles it is two phases.
- A phase that stores something an account owns also deletes it with the account and adds its export part, as `AGENTS.md`, Architecture, says ("Account data leaves with its owner").
- A phase that collects new personal data, keeps data longer, sets a cookie, uses browser storage or adds a third party has a to-do to update the privacy policy, and the terms when it changes what people may do ("The privacy policy follows the code").
- For feature, behaviour-change and bug-fix phases, it has an **outside-in TDD checklist**: tests ordered from the outermost layer (usually the use case's acceptance test) inward. Each test names the behaviour rules it proves (`B1`, `B2`). Every rule is proved by a test in some phase, or listed as manual with the reason.

When the work is too large for one plan, propose a board: each part gets its own plan, with 1-3 phases inside it if the part is large. Order the plans by their dependencies.

**Settle the plan's terms.** Alongside the phases, list every domain concept the plan touches: each entity, state, role, value or kind of event its behaviour rules, contracts and phases name, including the ones it only reads or passes along. Form fields, labels and UI state aren't domain concepts: leave them to the contracts. Check each against the glossary. A glossary is usually younger than the code, so expect gaps. Each concept ends up in one of these states:

- **Defined, and the code matches:** use the term exactly as written.
- **New:** propose an English name for the code, a one-line definition, and a Basque name only if the concept appears in copy, download names or URL fragments; otherwise `Basque: none`. A name that already means something else elsewhere in the product (in another slice, say) gets a different one.
- **In the code, missing from the glossary:** draft the entry from the code (definition, identifier, file, and the Basque name from the UI copy) and offer to add it. The user may decline.
- **Defined, but wrong or stale,** or the plan stretches it to a new meaning: propose the updated entry.
- **To rename:** the user wants a better name than the code's, or the glossary lists the concept as an open naming decision. Ask for the decision. If the code should follow, offer a **rename phase**: a pure refactor, first in the plan, so the later phases already use the new name. If the user defers the rename, the entry still takes the agreed name, marked rename pending.

The Basque names in a plan are proposals: the phase that writes an entry asks the user to confirm its Basque name before writing it. Ask only for concepts the site shows; never ask the user to translate one that stays in the code. Draft each entry by the glossary's own rules, or by [references/glossary-guide.md](references/glossary-guide.md) when it states none or doesn't exist yet. Done when every concept on the list is in one of those states with the user's agreement, or the user has declined it. The identifiers the phases introduce follow the agreed names.

Present the breakdown and the terms, with every concept on the list and its state (the ones already defined on one line), and ask for approval. If the user pushes back on a boundary or a contract, iterate in the conversation.

## Step 4: Decide whether the plan deserves a file

A plan file earns its keep when it records decisions worth coming back to: phases someone will carry out across several sessions, contracts that were debated, an ordering that isn't obvious from the code. Otherwise it's bookkeeping that starts going stale the moment work begins.

If most of these hold for the approved breakdown, ask the user before writing:

- One phase, or two that would land in one sitting, each one commit's worth.
- No real contract decisions: nothing new on the public surface, or a shape nobody debated.
- No alternatives weighed.
- No handoff: work starts now, in this session.

Offer two options with the concrete reasons: **execute directly** (keep the phases as a checklist in the conversation and start now, with the same small-commit discipline `execute-plan` uses, writing the agreed terms to the glossary in the commit that introduces their code) or **write the plan anyway** (for a record, a handoff, or later). Recommend executing directly; it's the user's call. Skip this step for plans that are clearly multi-phase or decision-heavy.

## Step 5: Write the plan

Once the user has approved the phases:

1. Create `.agents/plans/<kebab-name>/` if it doesn't exist yet.
2. Write `brief.md` from the brief template: the brief as it stands after the grilling, rewritten clearly, with links to every piece of external material it relies on. It records what was asked for, so it stays as written from here on.
3. Write `plan.md` (single plan), or one `NN-<kebab-desc>.plan.md` per part plus `board.md` (board), from the templates.
4. Save any assets gathered while planning (screenshots, reference material) into the folder.

**Plan mode:** when this runs inside Claude Code's plan mode, the harness only allows edits to its own plan file. Still try to write to the plans folder and let the permission prompt ask the user; only if they reject it, fall back to the harness's plan file.

Tips for good phases:

- Phase titles read like commit subjects: short and imperative.
- To-dos are specific enough for someone else to carry out. Avoid "handle" or "support" without concrete files or behaviour.
- More than about 10 to-dos is probably two phases.
- A behaviour rule that reads like a to-do ("add a 403 check to the route") is implementation; restate it as what a caller observes ("another user's id answers 403").
- Decisions with a reason behind them stay in **Context**; the rules they produce go in **Behaviour**.
- Work left out on purpose goes in **Open questions and risks** as `Deferred`, with why.

## Step 6: Hand off

1. Show the user the path you wrote.
2. **Offer an audit:** a pass over the plan that checks its scope, ordering, names, edge cases and tests against the code, before anyone executes it. Recommend it for multi-phase plans and boards. If the user accepts, follow [references/audit-guide.md](references/audit-guide.md), then come back here.
3. **Don't start executing.** Suggest `/execute-plan <plan folder>` when they're ready, ideally in a fresh session or after compacting the context.

## Autopilot plans

When the user asks for a plan to run on autopilot (unattended, in the `factory` workflow: [0014](../../../docs/decisions/0014-unattended-plan-execution.md)), nobody will be there to answer while it runs, so settle everything now. On top of the steps above:

- **Before writing,** raise every open question with your recommendation, and record each answer in **Open questions and risks** as `Resolved`. A plan on autopilot is written with no `Open` question left; `Deferred` stays for work left out on purpose.
- **Mark each phase that needs the user to look** with a `> Sign-off:` line saying what to check: a change to how the UI looks, a decision record to accept, the design-system artifact. That phase still runs, and its pull request waits for the check.
- **Write `**Autopilot:** on`** under the plan's title, or the board's, where it covers every plan on the board. On a board without its own marker, a plan may carry one: it runs unattended when its turn comes, and a plan without one waits for a session, holding up the plans after it ([0029](../../../docs/decisions/0029-autopilot-per-plan.md)).

## Edge cases

- **A one-liner** (a typo, a trivial rename): say a plan is overkill and suggest just making the change, without steps 1-3.
- **Several valid approaches:** present them briefly and ask the user to pick before drafting phases.
- **The user wants the file immediately**, without discussing contracts or phases: explain once why the conversation matters. If they still want to skip it, draft with your best guess and list the assumptions at the top of the plan.
