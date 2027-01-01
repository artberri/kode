# Deployment

KODE runs as a Cloudflare Worker built with OpenNext, beside a small `kode-jobs` Worker that runs the scheduled jobs ([decision 0024](decisions/0024-jobs-worker.md)) and a `kode-redirect` Worker that answers the short links on `kode.eus/k/*` and `/q/*` ([decision 0006](decisions/0006-redirect-worker.md)), on the Workers free plan. The `deploy` job in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) deploys every push to `main` once the QA job passes. Changes reach `main` only by squash-merging a pull request ([decision 0010](decisions/0010-deploy-through-pull-requests.md)), so a merge is a deploy. Pull requests are checked but never deployed.

What the Worker needs lives in [`wrangler.jsonc`](../wrangler.jsonc): two custom domains, `kode.eus` for the site and `app.kode.eus` for the dashboard ([decision 0008](decisions/0008-app-subdomain-same-app.md)), and later its bindings. The resources it binds (D1, KV, R2) live in [`infra/`](../infra/), managed with OpenTofu ([decision 0012](decisions/0012-opentofu-infrastructure.md)): see [Infrastructure](#infrastructure). Deploying creates each domain's proxied DNS record and attaches it to the Worker. Those records belong to Wrangler: don't edit them in the dashboard or manage them with OpenTofu, which would fight Wrangler over them. The `workers.dev` and preview URLs are off, so each host has a single address.

## One-time setup

These live outside the repository, in the Cloudflare dashboard and the GitHub repository settings. Do them once, before the first deploy.

1. **API token.** Use an account-owned token, so the deploy doesn't depend on any one user: _Manage Account → Account API Tokens → Create Token_. It needs exactly these policies:
    - _Entire account_: **Workers → Admin** (creating the Worker needs Admin; Editor on the `kode` Worker is enough once it exists) and **Account Settings → Read**.
    - _Specified domains → `kode.eus`_: **Workers Routes → Write**, to attach the custom domain.
    - For OpenTofu ([Infrastructure](#infrastructure)): _Entire account_: **D1 → Edit**, **Workers KV Storage → Edit**, **Workers R2 Storage → Edit**, **Email Sending → Edit** (for the sending domain in [`infra/email.tf`](../infra/email.tf): Cloudflare offers it only on the account, not on a zone) and **Turnstile Sites → Edit**, under App Security (for the widget in [`infra/turnstile.tf`](../infra/turnstile.tf)); _Specified domains → `kode.eus`_: **DNS → Edit**, **Zone Settings → Edit**, **Dynamic URL Redirects → Edit** (Cloudflare's docs also call it Single Redirect) and **SSL and Certificates → Edit**.

    Workers are account resources: a Workers permission in a policy scoped to the `kode.eus` zone grants nothing, and the deploy then fails with "No access to the specified resource". The **Edit Cloudflare Workers** template can produce exactly that policy, so check each policy's scope before saving. Leave the IP filter empty, since GitHub's runners have no fixed addresses.

2. **GitHub secrets.** In the repository, go to _Settings → Environments_ and create a `production` environment. Add two secrets to it: `CLOUDFLARE_API_TOKEN` (the token) and `CLOUDFLARE_ACCOUNT_ID` (shown on the account's _Workers & Pages_ overview), and the three OpenTofu secrets from [Infrastructure](#infrastructure). To deploy only from `main`, set the environment's deployment branches to `main`.
3. **Custom domain records.** A deploy that adds a custom domain fails if the zone already has a record for that hostname, such as a CNAME at the apex. Before the first deploy with a new custom domain (`kode.eus`, `app.kode.eus`), delete any existing record for it in _DNS → Records_.
4. **Zone setup.** The `www` record and its redirect to `kode.eus`, the apex's SPF record (`v=spf1 include:zohomail.eu -all`: only Zoho Mail sends as the bare domain), Zoho Mail's MX and DKIM records, the Google and Zoho Mail ownership verification records, Always Use HTTPS, the minimum TLS version and HSTS with No-Sniff are managed in [`infra/zone.tf`](../infra/zone.tf), which says what each one is for: change them there, not in the dashboard, where the next apply would put them back. The free Universal SSL certificate covers `kode.eus` and every first-level subdomain (`www`, `app`); Advanced Certificate Manager isn't needed.

5. **Sign-in emails.** They go out from `no-reply@kode.eus` through Cloudflare Email Sending ([decision 0009](decisions/0009-cloudflare-email-sending.md)).
    - **Sending domain.** OpenTofu onboards `kode.eus` and keeps "Email preview" off ([`infra/email.tf`](../infra/email.tf)), so sign-in codes never sit in the activity log. Onboarding adds the SPF, DKIM and bounce MX records under `cf-bounce` and a DMARC record at `_dmarc`: check them in _DNS → Records_ after the first apply, and review the DMARC policy. If the domain was onboarded by hand first, add an `import` block for it, or the apply fails.
    - **Test addresses.** Until the Workers Paid plan, Cloudflare delivers only to destination addresses verified in the account: verify each one you test with in the dashboard. They stay out of the repository, which is public.
    - **`CHALLENGE_SECRET`.** The HMAC key for sign-in codes, a Worker secret: `openssl rand -base64 32 | node_modules/.bin/wrangler secret put CHALLENGE_SECRET`, before the first deploy that needs it. `wrangler.jsonc` lists it under `secrets.required`, so a deploy fails while it is missing. Changing it voids the codes already sent, nothing else. Locally it goes in `.dev.vars` with `APP_ORIGIN`, as [`.dev.vars.example`](../.dev.vars.example) shows.
    - **`TURNSTILE_SECRET` and `TURNSTILE_SITE_KEY`.** The sign-in forms' Turnstile widget ([decision 0026](decisions/0026-turnstile-bot-check.md)), which OpenTofu creates. Once it exists, copy its secret from _Turnstile_ in the dashboard into `node_modules/.bin/wrangler secret put TURNSTILE_SECRET`, and its site key, from `tofu output turnstile_site_key` or the same page, into `TURNSTILE_SITE_KEY` in `wrangler.jsonc`. The deploy fails while the secret is missing or the site key differs from the output. Locally, `.dev.vars` holds Turnstile's test keys.
    - **Daily quota.** A new account starts with a small daily quota; past it, sign-ins answer "send failed" and the log line carries `E_DAILY_LIMIT_EXCEEDED`. Ask Cloudflare for more before opening sign-up widely.

6. **Pull requests only.** In _Settings → General → Pull Requests_, allow squash merging only, with "Pull request title and commit details" as the default message, and turn on "Allow auto-merge" and "Automatically delete head branches". Then, in _Settings → Rules → Rulesets_, add a branch ruleset on the default branch, enforcement _Active_, with **Repository admin** on the bypass list, mode _Always_, and these rules:
    - Restrict deletions, block force pushes, require linear history and require signed commits. GitHub signs the squash merges itself.
    - Require a pull request before merging, with 0 required approvals (the maintainer can't approve their own pull requests), conversation resolution required, and squash as the only allowed merge method.
    - Require status checks to pass: `QA`, `Commit messages` and `PR title`, from GitHub Actions. Leave "Require branches to be up to date" off: the deploy job runs QA again on `main` before it deploys.

7. **Analytics Engine.** The redirect Worker writes each visit to a short link to the `kode_hits` dataset, through its `HITS` binding ([decision 0007](decisions/0007-analytics-engine-stats.md)). Enable Analytics Engine on the account first (_Storage & databases → Analytics Engine_ in the dashboard), or the deploy of `kode-redirect` fails with error 10089.

## Infrastructure

OpenTofu, in [`infra/`](../infra/), manages the D1 database `kode`, the KV namespace `kode-links` and the R2 bucket `kode-uploads`, all in the EU jurisdiction and protected by `prevent_destroy` ([decision 0012](decisions/0012-opentofu-infrastructure.md)), the zone setup in [`infra/zone.tf`](../infra/zone.tf), the Email Sending domain in [`infra/email.tf`](../infra/email.tf), and the Turnstile widget of the sign-in forms and the report form in [`infra/turnstile.tf`](../infra/turnstile.tf) ([decision 0026](decisions/0026-turnstile-bot-check.md)). The DNS records of the Custom Domains stay with Wrangler. The deploy job applies it before the Worker deploys, and stops before the apply if the plan would delete or replace anything ([`scripts/check-tofu-plan.mts`](../scripts/check-tofu-plan.mts)): `prevent_destroy` can't catch a resource whose block was removed. A deliberate delete relaxes that check in its own pull request. After the apply, it checks that the binding ids in `wrangler.jsonc`, `wrangler.jobs.jsonc` and `wrangler.redirect.jsonc` match `tofu output` ([`scripts/check-binding-ids.mts`](../scripts/check-binding-ids.mts)), and stops before the Worker deploys if they don't: a new or recreated resource needs its id copied into `wrangler.jsonc`. Then it applies the pending D1 migrations in `reylo/migrations/` with `wrangler d1 migrations apply DB --remote` ([decision 0028](decisions/0028-reylo-d1.md)), so the new Worker finds its tables, and a failed migration stops the deploy too. Then it deploys the jobs Worker from the same commit with `bun run deploy:jobs`; the token's **Workers → Admin** covers it and its cron trigger. Last, it deploys the redirect Worker with `bun run deploy:redirect`, so its routes go live after the app that writes the redirect entries; the token's **Workers Routes → Write** on `kode.eus` covers its four routes, one per case of `/k/` and `/q/`, since a route's path matches with its case. The QA job checks the code is formatted and valid. proto installs OpenTofu from [`.prototools`](../.prototools); in your own checkout, run `proto trust .prototools` once first (worktrees and CI trust it themselves).

### Bootstrap

Done once, before the first deploy that runs OpenTofu, or the deploy fails at `tofu init`:

1. **State bucket.** `wrangler login`, then `node_modules/.bin/wrangler r2 bucket create kode-tofu-state --jurisdiction eu`. OpenTofu never manages this bucket: it needs it before it can run.
2. **State credentials.** _R2 → Manage API tokens → Create Account API token_, permission **Object Read & Write**, applied to `kode-tofu-state` only. Keep the Access Key ID and the Secret Access Key it shows once.
3. **Passphrase.** Generate one of at least 16 characters (`openssl rand -base64 32`) and keep it in the password manager: the state can't be read without it.
4. **Token.** Give `CLOUDFLARE_API_TOKEN` the OpenTofu permissions listed in [One-time setup](#one-time-setup).
5. **Secrets.** Add to the `production` environment: `TOFU_STATE_ACCESS_KEY_ID`, `TOFU_STATE_SECRET_ACCESS_KEY` and `TOFU_STATE_PASSPHRASE`, for example with `gh secret set TOFU_STATE_PASSPHRASE --env production`.

### Running OpenTofu locally

Only CI applies. Locally, plan, to see what a change will do or to check an `import` before pushing it:

Copy [`infra/.env.example`](../infra/.env.example) to `infra/.env`, which is gitignored, fill it in from the password manager, and run `bun run infra:plan`: it loads the file and runs `tofu init` and `tofu plan`. Keep the file in `infra/`: Bun loads a `.env` at the repository root into every script, the app's included. `tofu fmt -recursive infra` formats the code. After changing a provider version, refresh the lock file for CI's platform as well as yours: `tofu -chdir=infra providers lock -platform=linux_amd64 -platform=linux_arm64 -platform=darwin_arm64 -platform=darwin_amd64`.

A plan only reads, so give your machine a read-only token of its own rather than the deploy token: _Manage Account → Account API Tokens → Create Token_, with **D1 → Read**, **Workers KV Storage → Read**, **Workers R2 Storage → Read** and **Email Sending → Read** on the account, and **DNS → Read**, **Zone Settings → Read**, **SSL and Certificates → Read** and **Dynamic URL Redirects → Read** on `kode.eus`. A missing one shows as a `403 Forbidden` on the resources it covers.

### Losing the state

R2 has no object versioning, so a deleted or corrupted state object, or a lost passphrase, means rebuilding the state; the resources themselves are untouched. An apply on an empty state fails rather than duplicating anything, since the names are taken. To rebuild:

1. If the passphrase is lost, choose a new one and update `TOFU_STATE_PASSPHRASE`; delete the unreadable state object.
2. Add an `import` block for each resource to `infra/` (the D1 id from `wrangler d1 list`, the KV id from `wrangler kv namespace list`, the bucket as `<account_id>/kode-uploads/eu`, and the zone's own import blocks, which stay in the code).
3. Plan locally until it shows only imports and no changes, then ship it through a pull request.

## Before launch

[LAUNCH.md](LAUNCH.md) lists what is left before the public launch, starting with the Workers Paid plan and the blocklist import's cron.

## Reading abuse reports

Nothing acts on the reports people send at `kode.eus/salatu` until the admin view exists; they are rows of `abuse_reports`, with the report's `reason`, `description` and `created_at`, and `short_link_id`, the link's id. Read them with Wrangler, which needs a token with D1 access, and join `short_links` to see which code each is about:

```sh
node_modules/.bin/wrangler d1 execute DB --remote --command "select r.created_at, r.reason, r.description, l.code, l.destination, l.status from abuse_reports r join short_links l on l.id = r.short_link_id order by r.id desc limit 50"
```

`created_at` is in Unix milliseconds. A report is deleted with its link, so a link that is gone leaves no row. To pause a reported link, ask its owner, or edit its `status` and its KV entry together: a row changed alone leaves the redirect as it was. The report form's per-IP limit is the `REPORT_LIMITER` binding in `wrangler.jsonc`.

## Software factory

The [`factory` workflow](../.github/workflows/factory.yml) runs plans marked `**Autopilot:** on` unattended, one phase per run ([decision 0014](decisions/0014-unattended-plan-execution.md)), on the owner's Claude subscription. A board's marker covers all its plans; on a board without one, a plan may carry its own, and the board's next ready plan runs only when it has one, so a manual plan holds up the board until a session finishes it ([decision 0029](decisions/0029-autopilot-per-plan.md)). Runs wait for older ones rather than sharing a concurrency group ([decision 0015](decisions/0015-queue-factory-runs.md)), and their commits are the owner's, signed ([decision 0016](decisions/0016-factory-commits-as-owner.md)). The workflow only runs from `main`, so a change to it takes effect once merged.

### One-time setup

1. **Claude GitHub App.** Install it from <https://github.com/apps/claude> on this repository only (_Only select repositories_), with read and write on contents, issues and pull requests. The action trades the job's OIDC token for the App's token, which pushes, opens pull requests and comments. Pushes made with it start the required checks, unlike the job's own token. Skip the workflow that `/install-github-app` offers to add: `factory.yml` replaces it.
2. **`CLAUDE_CODE_OAUTH_TOKEN` secret.** Run `claude setup-token`, which signs in through the browser and prints a long-lived token, then `gh secret set CLAUDE_CODE_OAUTH_TOKEN --repo artberri/kode` and paste it at the prompt. It is a repository secret, not a `production` one: the workflow has no environment. To rotate it, run both commands again.
3. **Actions may open pull requests.** In _Settings → Actions → General → Workflow permissions_, turn on "Allow GitHub Actions to create and approve pull requests". The stop rule ([`scripts/factory/leave-draft.sh`](../scripts/factory/leave-draft.sh)) runs after the action has revoked the App's token, so it opens its draft with the job's own token. Pushes made with that token start no checks, which a draft waiting for an answer doesn't need; the `@claude` run that resumes it pushes with the App's token.
4. **Signing key.** Factory commits are signed as the owner, so the ruleset's signed-commit rule accepts them. Make a key for this alone, with no passphrase, since nobody is there to type it: `ssh-keygen -t ed25519 -N "" -C "kode factory signing" -f <scratch dir>/factory_signing`. Add the public half to your GitHub account as a **signing** key (_Settings → SSH and GPG keys → New SSH key_, type _Signing Key_, or `gh ssh-key add <scratch dir>/factory_signing.pub --type signing --title "kode factory"`), store the private half with `gh secret set FACTORY_SSH_SIGNING_KEY --repo artberri/kode < <scratch dir>/factory_signing`, then delete both files. To rotate it, do the same and remove the old key from the account.
5. **Labels.** `factory` marks every pull request a run opens, and `needs-input` a draft waiting for the owner:

    ```sh
    gh label create factory --color 5319e7 --description "Opened by an unattended factory run"
    gh label create needs-input --color d93f0b --description "A factory run waits for an answer or a check"
    ```

### Starting a run

- **By hand:** _Actions → Factory → Run workflow_, or `gh workflow run factory.yml -f plan=<plan folder or file>`. An empty `plan` picks the first ready job among the autopilot plans ([`scripts/factory/next-job.mts`](../scripts/factory/next-job.mts)); a run whose phase already has an open pull request starts nothing and links it.
- **On merge:** merging a pull request labelled `factory` starts the first ready job among the autopilot plans, usually the next phase of the same plan. A pull request still labelled `needs-input` when merged starts nothing, nor does any other pull request.
- **From a pull request:** a comment mentioning `@claude` on a pull request labelled `factory` that the factory or the owner opened, from the owner or a collaborator, resumes the run on its branch. Comments from bots and from users without write access start nothing.

A run that fails, times out after 60 minutes (its wait included) or is cancelled leaves its work on a draft labelled `needs-input` with a link to its log. A run that ends with a pull request no OCR review has looked at turns it back into a draft labelled `needs-input`, with a comment saying so ([`scripts/factory/check-review.sh`](../scripts/factory/check-review.sh)). The owner merges every factory pull request; runs never merge.

### The merge gate

After a run's OCR review and fixes, the `gate` job of the workflow ([decision 0036](decisions/0036-risk-gated-factory-merges.md)) judges the pull request the run left open with [`scripts/factory/merge-gate.mts`](../scripts/factory/merge-gate.mts): red-line paths, size, the OCR review of the current head, open threads, failed checks and the plan's `**Automerge:** low-risk` marker. It leaves one comment (found by `<!-- merge-gate -->`) and one label, `gate:would-merge` or `gate:needs-owner`, replaced on each verdict by [`publish-gate.sh`](../scripts/factory/publish-gate.sh), which also creates the two labels when they are missing. When the rules find a pull request eligible, or would but for its plan's opt-in, a judge rates it too: a fresh Claude (Opus at high effort, pinned in the workflow) with no tools, no MCP servers and no project settings, given the plan's phase and the diff in its prompt ([`judge-prompt.md`](../scripts/factory/judge-prompt.md)), which answers `low`, `medium` or `high` with its reasons. The higher risk wins: anything but `low`, a failed or invalid answer, or a diff too long to send means `gate:needs-owner`, and the comment shows the judge's rating. It reads its rules and the judge's prompt from `main` and can't fail the factory run.

The repository variable `FACTORY_AUTOMERGE` (_Settings → Secrets and variables → Actions → Variables_) sets what it does: `off` does nothing, `shadow` (also when unset or unknown) comments and labels, and `on` does the same until auto-merge is built. Nothing merges by itself: the owner merges every factory pull request, and compares the verdicts with their own merges before anything changes.

### Reading a run's transcripts

Every run that starts Claude Code keeps its transcripts as an artifact named `transcripts-<run id>-<attempt>`, encrypted with [age](https://age-encryption.org) to the public keys in [`scripts/factory/transcripts.recipients`](../scripts/factory/transcripts.recipients), and kept 90 days ([decision 0034](decisions/0034-encrypted-factory-transcripts.md)). The repository is public, so anyone signed in can download the file, but only a key's owner can open it.

- **Fetch them** with `scripts/factory/fetch-transcripts.sh [runs]` (default 30), which needs `gh` and `age` and the private key at `~/.config/age/kode-factory.key` (or `KODE_FACTORY_AGE_KEY`). It skips the artifacts it already has (one per run attempt), and writes under `~/.local/share/kode/factory-transcripts` (or `KODE_FACTORY_TRANSCRIPTS`): `runs/<run id>/` holds each run as the runner kept it, and `claude/projects/` holds every run's sessions, subagents included, laid out as Claude Code keeps them.
- **Learn from them** with `retro` or `capture-learnings`, pointing Claude Code's config folder there for that one command: `CLAUDE_CONFIG_DIR=~/.local/share/kode/factory-transcripts/claude`, with the runner's checkout, `/home/runner/work/kode/kode`, as the project folder (`--cwd` for retro's script).
- **Add a reader or rotate the key:** `age-keygen -o <file>` makes one and prints its public key; add or replace that line in the recipients file. Runs encrypted before keep their old readers. Keep each private key outside the repository, with a copy in a password manager: losing every key loses the transcripts encrypted to it.

## Pushing to `main` by hand

A hotfix when a pull request can't merge (CI itself broken, say) is the maintainer's call, through the ruleset's admin bypass. Run `bun run qa` first, then push with the `pre-push` hook's override: `KODE_ALLOW_PUSH_TO_MAIN=1 git push origin main`. CI deploys it like any merge. Agents never do this: they run with the maintainer's credentials, which carry the bypass, so `.claude/hooks/guard-main.mts` blocks the push, the override and `--admin` for Claude Code.

## Deploying by hand

`bun run deploy` builds and deploys the app from your machine, with the credentials from `wrangler login`, `bun run deploy:jobs` the jobs Worker, and `bun run deploy:redirect` the redirect Worker. Use it only when CI can't deploy: every deploy should come from a commit on `main`.
