# 0012: Manage Cloudflare resources and zone setup with OpenTofu

**Status:** Accepted

## Context

Until now the only infrastructure in the repo is `wrangler.jsonc`: the Worker, its Custom Domains and its routes. The zone setup (the `www` record and redirect rule, Always Use HTTPS, the minimum TLS version, HSTS) was set by hand in the dashboard, as [DEPLOYMENT.md](../DEPLOYMENT.md) describes, and nothing notices when it changes. The MVP adds a D1 database, a KV namespace and an R2 bucket. The database and the bucket must be in the EU jurisdiction ([0007](0007-analytics-engine-stats.md)), which is set only at creation. The deploy job runs on every merge into `main` ([0010](0010-deploy-through-pull-requests.md)), so it can also bring the infrastructure into line before the code that needs it goes live. The maintainer is one person working mostly with coding agents, so a change to a resource or a zone setting should be a diff in a pull request, not a step to remember.

## Decision

- **OpenTofu, in `infra/`,** with the Cloudflare provider v5, both pinned; `.terraform.lock.hcl` is committed.
- **State** lives in the R2 bucket `kode-tofu-state` (EU jurisdiction) through the S3 backend, encrypted with OpenTofu's state encryption. The passphrase is a secret in the GitHub `production` environment and in the maintainer's password manager, never in the repo. The bucket is created once by hand, and only the CI token can reach it besides the maintainer.
- **OpenTofu manages:**
    - D1 `kode` (EU), KV `kode-links` and R2 `kode-uploads` (EU), each with `prevent_destroy`, so a change that would destroy one fails the apply.
    - In the `kode.eus` zone: the proxied `www` record, the `www` → apex redirect rule, Always Use HTTPS, minimum TLS 1.2, and the security header setting (HSTS and No-Sniff).
- **Wrangler keeps** the Worker, its routes and Custom Domains, and the DNS records those create. The bindings in `wrangler.jsonc` repeat the resource ids, and CI fails when they differ from `tofu output`.
- **Not managed:** the API token and the state bucket, which OpenTofu needs before it can run.
- **Only CI applies.** The deploy job runs `tofu apply`, then the migrations ([0028](0028-reylo-d1.md), which superseded 0011), then the Worker deploy, each step only if the one before passed; the QA job runs `tofu fmt -check` and `tofu validate`. Locally, OpenTofu only plans. Existing resources come in through `import` blocks, planned locally until the plan shows no changes before they are pushed, and the blocks stay in the code.
- **An exception to [0001](0001-self-host-everything.md):** CI and `scripts/worktree-setup.sh` download the proto plugin for OpenTofu from its GitHub URL pinned to a commit, OpenTofu itself through that plugin at the version in `.prototools`, and the providers `tofu init` fetches from the OpenTofu registry, checked against the hashes in `.terraform.lock.hcl`. None of these runs in a page or ships in the Worker.

## Alternatives considered

- **Wrangler's automatic provisioning.** No new tool, but it covers only the resources a Worker binds, not the zone settings, and it creates them implicitly during a deploy, with no plan to review first.
- **Terraform.** The same language and provider, but its licence (BSL) is not open source, and it has no state encryption: the state, which holds resource ids and settings, would sit in the bucket in plain text.
- **Pulumi.** Infrastructure in TypeScript, but it needs Pulumi Cloud or a self-managed backend with its own secrets setup, and its Cloudflare provider is bridged from the Terraform one, so it adds a layer without adding coverage.
- **Alchemy.** TypeScript-native and Cloudflare-first, but young, with a smaller set of zone resources and no track record for importing a live zone.

## Consequences

- Zone and resource changes are reviewed in pull requests, and a setting changed in the dashboard is reverted by the next deploy: the dashboard is no longer where these settings change.
- The CI token gains D1, KV and R2 Edit on the account, and DNS, Zone Settings, Single Redirect, and SSL and Certificates Edit on `kode.eus`. A leaked token can change more.
- Cloudflare configuration lives in two places, `infra/` and `wrangler.jsonc`, split as above.
- R2 has no object versioning: if the state is lost or corrupted, every resource is imported again from the `import` blocks. [DEPLOYMENT.md](../DEPLOYMENT.md) documents the recovery.
- The deploy job gets slower by a `tofu init` and a `tofu apply`, and gains a step that can fail before the Worker deploys.
- The downloads above are outside `bun.lock`; each is pinned by a commit, a version or a hash. A change to any of them is a change to this exception.
- This holds while the Cloudflare provider covers these resources and OpenTofu keeps state encryption; if either changes, revisit this record.
