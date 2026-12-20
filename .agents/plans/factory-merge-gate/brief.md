<!-- Written by create-plan from the conversation. Read-only once written. -->

# Brief: a merge gate for factory pull requests

## Description

Every factory pull request waits for the owner to merge it, even when it is small, reviewed and green. The owner wants something in the middle: after the OCR review and its fixes, an independent check weighs the change's risk and either lets it merge itself or asks for the owner's review. It starts in shadow mode, reporting what it would do while the owner keeps merging, and is switched on only once its calls match the owner's.

## Sources

- Addy Osmani, "Own the outer loop" (https://addyosmani.com/blog/own-the-outer-loop/): the human keeps the verdict and the answerability at the boundary.
- Kief Morris, "Humans and Agents in Software Engineering Loops" (https://martinfowler.com/articles/exploring-gen-ai/humans-and-agents.html): be on the loop, improving the harness, rather than in it.
- Autosana, "What is a software factory?" (https://autosana.ai/blogs/what-is-a-software-factory): widen autonomy where checks are cheap and hard to fake.
- Gitpod memo automations (https://github.com/gitpod-io/memo/tree/main/.ona/automations): a pr-reviewer agent that merges; labels as the state machine; "Do NOT" lists.
- Ona and Rootly's low-risk approval policies: deterministic red lines (size, migrations, infra/CI, auth) that no model can override, the higher of two risk calls wins, shadow mode first, approval tied to the head commit, one off-switch.
- TypeSafe's Jev (https://docs.typesafe.ai/introduction): a cheap typed-decision API with probabilities; no GitHub integration. Considered as a later second vote, not now.
- Claude Approvals: needs a Team or Enterprise plan, which the owner doesn't have.
- The owner's reading notes: the vault note "Software factories reading list".

## Context

- The repository is public and `main` deploys to production on every merge.
- The ruleset on `main` needs 0 approvals, every thread resolved and the QA, Commit messages and PR title checks; today the only gate is the owner clicking merge.
- Decisions agreed while planning:
    - Limits count production code only: the project writes many tests and docs.
    - The plan opts in per plan with a marker, like `**Autopilot:** on`.
    - Merges in the final phase use the owner's own GitHub App, so they start the deploy and the next phase and show as the App in the history.
    - The plan runs in sessions, not on autopilot: it changes the factory itself.
