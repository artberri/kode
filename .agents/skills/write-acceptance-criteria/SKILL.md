---
name: write-acceptance-criteria
description: >-
    Write acceptance criteria for a feature by cross-referencing its GitHub issues, the docs, the designs and the
    codebase, flag conflicts and gaps between them, and write the agreed criteria back to the tickets. Also revises
    existing criteria. Use whenever the user wants acceptance criteria written, drafted, reviewed or updated:
    `/write-acceptance-criteria <ticket>`, "write the AC for this epic", "draft acceptance criteria", "what should the AC
    be", "update the AC", "the AC needs changing". For turning criteria into an implementation plan, use `create-plan`.
argument-hint: "[ticket | update <ticket>]"
metadata:
    template-revision: "3"
---

# Write acceptance criteria

Turns what a team has said about a feature, across its tickets, specs, designs and discussions, into acceptance criteria a developer can build against and a test can check. The value is in the cross-referencing: the sources rarely agree, and the conflicts and gaps are what the team needs to settle before anyone builds.

**Nothing is written to a ticket until the user has approved the draft.**

## Modes

| Invocation                                   | Mode                                                                                                                                                                                      |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/write-acceptance-criteria <ticket>`        | **Fresh:** write criteria for a feature from scratch.                                                                                                                                     |
| `/write-acceptance-criteria update <ticket>` | **Revision:** read the existing criteria, apply a change, and show a diff before writing. Follow [references/revision-guide.md](references/revision-guide.md) instead of the steps below. |

If the user asks to update or change existing criteria, or a ticket already has criteria, use revision mode.

## Product context

KODE is a set of Basque-first web tools: a free QR code generator that runs in the browser, short links with click stats, and bio pages at `kode.eus/<name>`. Features can target:

- **Visitors**, with no account: people using the anonymous QR generator, opening a bio page, following a short link or scanning a dynamic QR code. They see only public pages on `kode.eus`, which never set a cookie.
- **Signed-in users**, on `app.kode.eus`: one account holds one bio page and its links, QR codes and stats. They act only on their own; another user's link or page is out of reach.
- **Admins:** the admin view disables a link or a user and renames a bio page.

A feature that targets one kind gets no scenarios for the others: a dashboard feature has no visitor scenarios beyond being sent to sign-in. Workspaces, team roles and paid plans are later phases ([ROADMAP.md](../../../docs/ROADMAP.md)): no criteria cover them unless the feature's issue says so.

## Step 1: Gather the inputs

Ask for what's missing in one message, and don't ask again for anything the user already gave:

1. **The issue:** the GitHub issue for the feature (`#12`), usually an epic whose sub-issues are the work items, or one sub-issue.
2. **The docs:** the sections of `docs/` that define it. Take them from the issue's "Docs:" line first; ask only if it has none.
3. **The design:** the artboards on the page-designs canvas that show it. Optional: most MVP screens aren't designed yet. Look for them by title in the canvas index first.

## Step 2: Check the tools

For each source the inputs need, check that its tool is available in this session: the MCP tool or CLI named below. Teammates may have the same MCP server under a different name, so if the named tool is missing, look for one that does the same job before falling back.

When a source's tool is unavailable, say so and use its fallback: ask the user to paste the content, or to share screenshots. Never skip a source silently; if the user chooses to go without it, note that in the draft.

## Step 3: Read the sources

Read them in parallel. For each, note what it says about the feature's behaviour, and where.

### Issues

- Read the issue with `gh issue view <number> --comments`; comments hold the decisions taken on it. For an epic, list its sub-issues with `gh api repos/artberri/kode/issues/<number>/sub_issues`. A sub-issue's body names its epic ("Part of #N"): read the epic too, for context.
- For each sub-issue, note its title, description, labels, and any existing `## Acceptance criteria` section. If one already has criteria, say so and offer revision mode before going on: a fresh run rewrites what someone may have edited by hand.
- Sub-issues with user-facing work get a criteria group. Issues labelled `decision`, and `area:foundations` issues with no visible behaviour (such as setting up storage), stay in the cross-reference table but get no group. The epic (`epic`) gets the summary.
- Fallback: ask the user to paste the issue and its sub-issues.

### Docs

- There are no per-feature specs: the product is defined in `docs/`, read with the Read tool. [MVP.md](../../../docs/MVP.md) holds the scope and what counts as done; [ARCHITECTURE.md](../../../docs/ARCHITECTURE.md) how it works and its open decisions; [URLS.md](../../../docs/URLS.md) the URL map, usernames, reserved words and codes; [STATS_PRIVACY.md](../../../docs/STATS_PRIVACY.md) what a hit records and never records; [docs/decisions/](../../../docs/decisions/README.md) the accepted records.
- Start from the links in the issue's "Docs:" line, then the `MVP.md` section for the issue's area.
- Extract the requirements, scope statements and the user kinds the feature targets. Anything marked _(open)_ or "later" is a gap or out of scope, never a criterion.

### Designs

- Designs are two Claude Design artifacts; read the page designs with the Artifact tool (`action: "read"`, by `path`), never by fetching the URL:
    - the page designs canvas, <https://claude.ai/artifact/2wW9ukFJgUKkkZY7ozi2SA>: read `project/canvas.json` for the artboard titles, then the `project/<name>.dc.html` of each artboard in scope. An artboard is approved when its title says so ("✓"); the others are explorations. Its comments (`ArtifactComments`, `action: "read"`) often hold decisions.
    - the design system, built from this repo: `design-system/README.md` and `design-system/components/<Component>/README.md`, for components and their states.
- Extract the screens, the labels on actions, each screen's states (empty, loading, error, populated) and what changes after an action.
- A screen the feature needs with no artboard is a gap: flag it, never invent its design.
- Fallback: ask the user for screenshots. If the canvas can't be read, ask for screenshots before going on rather than skipping it.

### The code

A light, read-only check of what exists:

- Whether some of the feature already exists. Use `AGENTS.md` / `CLAUDE.md` to find where features live before searching.
- What gates access (role, plan or account checks): it tells you which user kinds the criteria must cover.
- The glossary: [docs/GLOSSARY.md](../../../docs/GLOSSARY.md), and the slice glossaries it links to, for the agreed name of each domain concept the sources mention. Code is in English and the site in Basque, so each entry pairs both names.

## Step 4: Cross-reference and flag

Before drafting, build a cross-reference table, one row per requirement, one column per source you read:

| Requirement                                       | Issues | Docs | Design | Conflict or gap        |
| ------------------------------------------------- | ------ | ---- | ------ | ---------------------- |
| A paused link shows a page instead of redirecting | ✓      | ✓    | —      | No design for the page |
| Usernames are 3–30 characters                     | —      | ✓    | —      | Not in the issue       |

Then flag:

- **Conflicts:** sources that say different things about the same behaviour. State both and ask which wins.
- **Gaps:** behaviour implied but never specified. Propose the question to ask the product owner.
- **Ambiguous tickets:** a description that's unclear. Propose a clarifying question.
- **Edge cases:** raised in issue or canvas comments, shown in design states, or that follow from the domain.
- **Terms**, when the project has a glossary: a source calling a concept by another word than the glossary's (state both; the criteria use the glossary's unless the user decides otherwise), a word the glossary defines differently, or a new concept it lacks (propose a name). `create-plan` settles the glossary's entries when the work is planned.

Apply the scope rules from **Product context**: user kinds a feature doesn't target get no scenarios and no gap flags.

## Step 5: Draft the criteria

Group the criteria by the tickets that hold user-facing work (step 3). If there are none yet, group them by functional area.

Each group is a checklist of observable rules under an `## Acceptance criteria` heading, written in English with on-screen text quoted in Basque. Use "Given … when … then" only where the context matters:

```
- [ ] A visitor who opens kode.eus/k/<code> for an active link lands on its destination (302).
- [ ] A paused link shows the KODE "link paused" page instead of redirecting.
- [ ] Given a code typed in capitals, when it's opened, then it finds the same link.
```

The epic gets the same heading with a short summary in sentences: "When a user does X, they see Y. If Z, they see W instead."

The repository and its issues are public: criteria never hold prices, plan amounts, people or organisations to contact, or business notes.

For each screen or functional area, consider these and keep the ones that apply:

- The happy path, and what changes after the action succeeds.
- Loading, empty and error states, and invalid input with its Basque error message, which says what's wrong and gives an example.
- Each action: its Basque label, when it's disabled (and the reason shown), and where it leads.
- The user kinds in scope (see **Product context**): a visitor, a signed-in user on their own data, and someone reaching another user's link or page.
- Public pages: no cookie on any `kode.eus` response, and only the fields `STATS_PRIVACY.md` lists for each recorded hit.
- Names and codes: username rules and reserved words, case-insensitive codes, unknown, paused and blocked links.
- Abuse: rate limits and blocked destinations, and what the person sees when they hit one.
- Phone and desktop widths, and keyboard use.
- Existing data: links, QR codes and bio pages already made keep working, a printed code above all.
- The edge cases flagged in step 4.

Each criterion states something a user or a test can observe, not how it's built, in the glossary's terms.

## Step 6: Get approval

Present the open conflicts and gaps first, then the full draft, grouped. Say plainly that nothing will be written until the user approves. Revise and present again until they do.

## Step 7: Write the criteria back

Once the user approves, for each issue with a criteria group:

1. Read its current body, and keep everything outside the criteria section as it is: the description, "Part of #N" and the "Docs:" line.
2. If it already has an `## Acceptance criteria` section, replace that section in place; otherwise append one. Two criteria sections in one issue end up contradicting each other.
3. Write it back with `gh issue edit <number> --body-file <file>`, the file in the scratchpad.

Criteria for the feature as a whole, with no sub-issue to hold them, go in the epic. Then list what was written:

```
Criteria written to:
- #18 Redirect handler for /k/ and /q/ ✓
- #22 Report page /salatu ✓
```

If `create-plan` is available, suggest it as the next step: the criteria become the plan's behaviour rules.

## Rules

- Read-only on the codebase: never write code or change project files.
- Never write to a ticket before the user approves the draft or the diff.
- Keep a ticket's existing description; change only its criteria section.
