# Deployment

KODE runs as one Cloudflare Worker, built with OpenNext, on the Workers free plan. The `deploy` job in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) deploys every push to `main` once the QA job passes. Changes reach `main` only by squash-merging a pull request ([decision 0010](decisions/0010-deploy-through-pull-requests.md)), so a merge is a deploy. Pull requests are checked but never deployed.

What the Worker needs lives in [`wrangler.jsonc`](../wrangler.jsonc): two custom domains, `kode.eus` for the site and `app.kode.eus` for the dashboard ([decision 0008](decisions/0008-app-subdomain-same-app.md)), and later its bindings (D1, KV, R2). Deploying creates each domain's proxied DNS record and attaches it to the Worker. Those records belong to Wrangler: don't edit them in the dashboard or manage them with OpenTofu, which would fight Wrangler over them. The `workers.dev` and preview URLs are off, so each host has a single address.

## One-time setup

These live outside the repository, in the Cloudflare dashboard and the GitHub repository settings. Do them once, before the first deploy.

1. **API token.** Use an account-owned token, so the deploy doesn't depend on any one user: _Manage Account → Account API Tokens → Create Token_. It needs exactly these policies:
    - _Entire account_: **Workers → Admin** (creating the Worker needs Admin; Editor on the `kode` Worker is enough once it exists) and **Account Settings → Read**.
    - _Specified domains → `kode.eus`_: **Workers Routes → Write**, to attach the custom domain.

    Workers are account resources: a Workers permission in a policy scoped to the `kode.eus` zone grants nothing, and the deploy then fails with "No access to the specified resource". The **Edit Cloudflare Workers** template can produce exactly that policy, so check each policy's scope before saving. Leave the IP filter empty, since GitHub's runners have no fixed addresses.

2. **GitHub secrets.** In the repository, go to _Settings → Environments_ and create a `production` environment. Add two secrets to it: `CLOUDFLARE_API_TOKEN` (the token) and `CLOUDFLARE_ACCOUNT_ID` (shown on the account's _Workers & Pages_ overview). To deploy only from `main`, set the environment's deployment branches to `main`.
3. **Custom domain records.** A deploy that adds a custom domain fails if the zone already has a record for that hostname, such as a CNAME at the apex. Before the first deploy with a new custom domain (`kode.eus`, `app.kode.eus`), delete any existing record for it in _DNS → Records_.
4. **`www` redirect.** A custom domain answers only its exact hostname, so `www.kode.eus` needs two things in the `kode.eus` zone:
    - a proxied DNS record for `www`: type `AAAA`, content `100::`. Requests never reach that address.
    - a redirect rule (_Rules → Redirect Rules_, or the "Redirect from WWW to root" template): requests to `www.kode.eus` get a 301 to `https://kode.eus` with the same path, and the query string is kept.
5. **HTTPS.** _SSL/TLS → Edge Certificates → Always Use HTTPS_ on, which redirects `http://` for the whole zone without spending a redirect rule. The free Universal SSL certificate covers `kode.eus` and every first-level subdomain (`www`, `app`); Advanced Certificate Manager isn't needed. On the same page, _Minimum TLS Version_ is TLS 1.2, and HSTS is on with a 1-month max-age, No-Sniff on, and subdomains and preload off: browsers cache HSTS, so raise the max-age only after a stretch without problems, and turn on subdomains only once every subdomain serves HTTPS.

6. **Pull requests only.** In _Settings → General → Pull Requests_, allow squash merging only, with "Pull request title and commit details" as the default message, and turn on "Allow auto-merge" and "Automatically delete head branches". Then, in _Settings → Rules → Rulesets_, add a branch ruleset on the default branch, enforcement _Active_, with **Repository admin** on the bypass list, mode _Always_, and these rules:
    - Restrict deletions, block force pushes, require linear history and require signed commits. GitHub signs the squash merges itself.
    - Require a pull request before merging, with 0 required approvals (the maintainer can't approve their own pull requests), conversation resolution required, and squash as the only allowed merge method.
    - Require status checks to pass: `QA`, `Commit messages` and `PR title`, from GitHub Actions. Leave "Require branches to be up to date" off: the deploy job runs QA again on `main` before it deploys.

## Pushing to `main` by hand

A hotfix when a pull request can't merge (CI itself broken, say) is the maintainer's call, through the ruleset's admin bypass. Run `bun run qa` first, then push with the `pre-push` hook's override: `KODE_ALLOW_PUSH_TO_MAIN=1 git push origin main`. CI deploys it like any merge. Agents never do this: they run with the maintainer's credentials, which carry the bypass, so `.claude/hooks/guard-main.mts` blocks the push, the override and `--admin` for Claude Code.

## Deploying by hand

`bun run deploy` builds and deploys from your machine, with the credentials from `wrangler login`. Use it only when CI can't deploy: every deploy should come from a commit on `main`.
