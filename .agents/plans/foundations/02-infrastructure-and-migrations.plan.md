<!-- Board: ./board.md -->

# Plan: Infrastructure as code, bindings and migrations

**Issue:** #6 (epic #1)

## Goal

Manage KODE's Cloudflare resources and zone setup as code with OpenTofu, bind D1, KV and R2 to the app for local development and production, and set up the Drizzle migrations pipeline that applies the same migrations locally, in tests and in the deploy job. Every later table, binding and zone change builds on this.

## Behaviour

- **B1.** `tofu apply` with unchanged code changes nothing. — _proved by:_ manual, 2026-12-01: `bun run infra:plan` reports "No changes" once `infra/storage.tf` states D1's `read_replication` (before that, every plan updated D1 in place). The deploy after #59 never reached its apply: QA failed installing OpenTofu, which `.github/actions/toolchain` now retries.
- **B2.** A change that would destroy the D1 database, the KV namespace or the R2 bucket fails the apply before touching them. — _proved by:_ the `lifecycle` blocks in `infra/storage.tf` while a block is in the code, and B11's guard once it isn't: manual, 2026-12-01, a plan with the KV block removed exits 0 with "1 to destroy" (open question 11).
- **B3.** The state in `kode-tofu-state` is encrypted: the object in R2 isn't readable JSON, and a run without the passphrase fails. — _proved by:_ manual, 2026-12-01: `wrangler r2 object get kode-tofu-state/kode.tfstate --jurisdiction eu` returns only the PBKDF2 salt in clear and the state as `encrypted_data`. A plan with a wrong `TF_VAR_state_passphrase` fails with "decryption failed for all provided methods" (manual, 2026-12-01, phase 3).
- **B4.** The D1 database `kode`, the KV namespace `kode-links` and the R2 bucket `kode-uploads` are in the EU jurisdiction. — _proved by:_ manual, 2026-12-01: `wrangler d1 info kode` and `wrangler kv namespace list` report `"jurisdiction": "eu"`, and `wrangler r2 bucket info kode-uploads --jurisdiction eu` finds the bucket (EEUR).
- **B5.** After the zone import, `tofu plan` shows no changes, and the live behaviour holds: `http://` redirects to `https://`, `www.kode.eus/x?y=1` answers 301 to `https://kode.eus/x?y=1`, TLS below 1.2 is refused, and HSTS has a 1-month max-age without subdomains or preload. — _proved by:_ manual, 2026-12-01, before the import: `bun run infra:plan` shows "5 to import, 0 to add, 0 to change, 0 to destroy"; `curl` gets `http://kode.eus/` 301 to `https://kode.eus/`, `https://www.kode.eus/x?y=1` 301 to `https://kode.eus/x?y=1`, a protocol-version alert with `--tls-max 1.1`, and `strict-transport-security: max-age=2592000` with `x-content-type-options: nosniff`. After the deploy of #61 (run 46643532356): the apply reports "5 imported, 0 added, 0 changed, 0 destroyed" after the guard passed, a local plan then reports "No changes", and the same four `curl` checks give the same answers.
- **B6.** CI fails when the ids in `wrangler.jsonc` differ from `tofu output`: a different id or a missing binding fails, matching ids pass. — _proved by:_ `scripts/check-binding-ids.test.ts` ("bindingMismatches passes bindings whose ids match the outputs", "… fails a binding with a different id, naming it and both ids" and "… fails a missing binding")
- **B7.** Under `bun run dev` and `bun run preview`, `getCloudflareContext().env` has `DB`, `LINKS` and `UPLOADS`, backed by local storage in `.wrangler/state`. — _proved by:_ manual, 2026-12-01: a throwaway route handler (removed) wrote and read a D1 row, a KV key and an R2 object under `bun run dev` and again under `bun run preview`, which saw the rows and values `dev` wrote, so both use `.wrangler/state/v3`
- **B8.** `bun run db:migrate` applies pending migrations to the local D1 and records them; running it again applies nothing. `bun run dev` and `bun run preview` run it first. — _proved by:_ manual, 2026-12-01: with a throwaway table (removed, never committed), `bun run db:generate` wrote `0000_throwaway.sql`, `bun run db:migrate` created the table and recorded it in `__drizzle_migrations`, a second run left that one row, and a throwaway route under `bun run dev` listed the table
- **B9.** The deploy job runs `tofu apply`, then the remote migrations, then the Worker deploy; a failure in one step stops the later ones. — _proved by:_
- **B10.** The QA job fails on OpenTofu code that isn't formatted (`tofu fmt -check`) or doesn't validate. — _proved by:_ the QA job's `Check the OpenTofu code` step (bash `-e`), first run on PR #58; `tofu fmt -check` exits non-zero on a misformatted file (checked locally).
- **B11.** The deploy stops before the apply when the plan would delete or replace any resource, even one whose block (and so its `prevent_destroy`) was removed from the code. — _proved by:_ `scripts/check-tofu-plan.test.ts` ("destructiveChanges fails a resource whose block was removed, which plans a delete" and "… a replace in either order"), run by the deploy job's `Apply the infrastructure` step between `tofu plan -out` and `tofu apply`.

## Context

### Sources

- [brief.md](brief.md): decisions 1, 2, 10, 11 and 12.
- [decision 0007](../../../docs/decisions/0007-analytics-engine-stats.md): D1 in the EU jurisdiction, set only at creation.
- [DEPLOYMENT.md](../../../docs/DEPLOYMENT.md): the token, secrets and zone setup that are manual today.
- [FOOTGUNS.md](../../../docs/FOOTGUNS.md): run `cf-typegen` with no `.open-next/` on disk.
- OpenTofu docs: S3 backend (R2 endpoint), state encryption, `import` blocks; Cloudflare Terraform provider v5 docs: `cloudflare_d1_database`, `cloudflare_workers_kv_namespace`, `cloudflare_r2_bucket`, `cloudflare_dns_record`, `cloudflare_ruleset`, `cloudflare_zone_setting`. Check each name and attribute against the docs of the version pinned; none is installed yet.
- Drizzle docs for D1: `drizzle-kit generate`, `drizzle-kit migrate` with the `d1-http` driver, `migrate()` from `drizzle-orm/d1/migrator`. Not installed yet.

### Key files

| Area                       | Files                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Worker config and bindings | [wrangler.jsonc](../../../wrangler.jsonc), `cloudflare-env.d.ts` (generated)                                                                                                                                                                                                                                                                                             |
| Dev bindings               | [next.config.ts](../../../next.config.ts) (`initOpenNextCloudflareForDev()`)                                                                                                                                                                                                                                                                                             |
| Scripts and toolchain      | [package.json](../../../package.json), [.prototools](../../../.prototools), [scripts/worktree-setup.sh](../../../scripts/worktree-setup.sh), `scripts/check-hosts.sh` (from plan 01)                                                                                                                                                                                     |
| CI                         | [.github/workflows/ci.yml](../../../.github/workflows/ci.yml)                                                                                                                                                                                                                                                                                                            |
| New                        | `infra/` (OpenTofu), `drizzle.config.ts`, `migrations/`, `src/shared/db/schema/index.ts`, `scripts/db-migrate.ts`, `scripts/check-binding-ids.ts` and its pure comparison with a unit test                                                                                                                                                                               |
| Docs                       | [docs/DEPLOYMENT.md](../../../docs/DEPLOYMENT.md), [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md), [docs/FOOTGUNS.md](../../../docs/FOOTGUNS.md), [docs/PRE_PR_REVIEW.md](../../../docs/PRE_PR_REVIEW.md), [AGENTS.md](../../../AGENTS.md) (Cloudflare: "Infrastructure is `wrangler.jsonc` only"), [docs/decisions/README.md](../../../docs/decisions/README.md) |

### Contracts

- **Decision records:** the next two free numbers (0010 and 0011 if nothing lands first): Drizzle for schema, migrations and queries, with the schema location, the conventions plan 03 builds, the three apply paths and the "never Wrangler's migration commands" rule; and OpenTofu, with the state backend and encryption, what it manages and what Wrangler keeps, and `prevent_destroy`. Both supersede the "Infrastructure is `wrangler.jsonc` only" rule in `AGENTS.md` and close open decision 3 in `ARCHITECTURE.md` together with plan 03's stats record.
- **Cloudflare resources** (OpenTofu): D1 `kode` (EU), KV `kode-links` (EU, chosen in phase 2: the provider can set it, and link destinations can hold personal data), R2 `kode-uploads` (EU), all with `prevent_destroy`; zone `kode.eus`: the proxied `www` AAAA `100::` record, the `www` → apex redirect rule, Always Use HTTPS, minimum TLS 1.2, and the `security_header` setting (HSTS for 1 month without subdomains or preload, and No-Sniff). Not managed: the Worker, its routes and Custom Domains and their DNS records (Wrangler), the API token, the state bucket.
- **Bindings** (`wrangler.jsonc`): `DB` (D1), `LINKS` (KV), `UPLOADS` (R2, `jurisdiction: "eu"`), and the regenerated `cloudflare-env.d.ts`.
- **Secrets** (GitHub `production` environment): `CLOUDFLARE_API_TOKEN` (gains D1, KV and R2 Edit, account-wide; DNS, Zone Settings, Single Redirect and SSL and Certificates Edit on `kode.eus`), `CLOUDFLARE_ACCOUNT_ID`, the R2 S3 credentials for the state bucket, and the state passphrase.
- **Scripts:** `db:generate` (drizzle-kit), `db:migrate` (local), and the remote apply in the deploy job, all run with Node, not Bun: Wrangler, Miniflare and drizzle-kit are Node tools (`AGENTS.md`). Node 26 runs the TypeScript scripts directly, so their relative imports carry the `.ts` extension and they use no enums.

### Dependencies

Things only the user can do, and the phase each blocks:

- **Phase 1:** accept the Drizzle and OpenTofu records.
- **Phase 2, before it is pushed** (or the deploy job fails at `tofu init`): create `kode-tofu-state` (EU) and its R2 S3 credentials, choose the state passphrase, extend the CI token's permissions, and add the secrets to the `production` environment.
- **Phase 3:** read access to the live zone values in the dashboard, to record them before the import.

## Open questions and risks

| #   | Question or risk                                                                                                                                                                                                                                                                     | Source        | Affects | Status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Is there a proto plugin for OpenTofu?                                                                                                                                                                                                                                                | brief         | Phase 2 | Resolved: a community TOML plugin by appthrust (`proto plugin search tofu`). Use it with its locator pinned to a commit, not `main`, so CI's `setup-toolchain` and `worktree-setup.sh` install OpenTofu from `.prototools`                                                                                                                                                                                                                                                                                        |
| 2   | Does provider v5's `cloudflare_d1_database` set the EU jurisdiction? If not, the database is created by hand with `--jurisdiction=eu` and imported.                                                                                                                                  | 0007          | Phase 2 | Resolved: yes. Provider v5.29.0 has `jurisdiction = "eu"` on `cloudflare_d1_database` (set only at creation), so OpenTofu creates it; no manual step                                                                                                                                                                                                                                                                                                                                                              |
| 3   | Does R2 support the conditional writes `use_lockfile` needs? If not, rely on CI's `concurrency` group and never apply locally while CI runs; document it.                                                                                                                            | brief         | Phase 2 | Resolved: yes. R2 accepts `If-None-Match: *` on `PutObject` (R2 docs, Conditional operations), which is what `use_lockfile = true` sends; confirm with the first `tofu plan` against the bucket. CI's `concurrency` group stays as a second guard                                                                                                                                                                                                                                                                 |
| 4   | Can the encryption passphrase come from a variable or environment variable (early evaluation), so it never sits in the repo?                                                                                                                                                         | OpenTofu docs | Phase 2 | Resolved: yes. Since OpenTofu 1.8, variables are evaluated early in the `encryption` block, so `passphrase = var.state_passphrase` (sensitive, from `TF_VAR_state_passphrase`) works; `TF_ENCRYPTION` is the alternative. Pin OpenTofu 1.13.11                                                                                                                                                                                                                                                                    |
| 5   | Importing live zone settings: a wrong attribute changes HTTPS or redirects on the live site. The phase is done only when `tofu plan` shows no changes, and applies nothing before that.                                                                                              | brief         | Phase 3 | Open                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 6   | Does `drizzle-kit migrate` with `d1-http` work against an EU-jurisdiction database, and do `drizzle-kit` and `drizzle-orm` versions agree on the migrations folder layout? Pin both together.                                                                                        | brief         | Phase 5 | Resolved: pinned together at drizzle-orm 0.45.4 and drizzle-kit 0.31.11, the latest stable pair (1.0 is still a release candidate), which read the same `migrations/meta/_journal.json` (version 7) and the same `__drizzle_migrations` table. `d1-http` calls `/accounts/{account}/d1/database/{id}/query`, the endpoint Wrangler's remote D1 commands use, addressed by id whatever the jurisdiction. The first deploy confirms it: with no migrations it still creates `__drizzle_migrations` in the remote D1 |
| 7   | With no tables yet, `drizzle-kit generate` writes no migration, so the remote apply runs with nothing to do until #11 brings the first table. Prove the local and test paths here; the remote path is proved when the first table lands.                                             | brief         | Phase 5 | Resolved: an empty schema still makes `drizzle-kit generate` write `migrations/meta/_journal.json` with no entries, which is committed: without it `migrate()` and `drizzle-kit migrate` both fail with "Can't find meta/_journal.json file". The remote apply runs with nothing to migrate until #11                                                                                                                                                                                                             |
| 8   | Does `getPlatformProxy()` in a Node script persist to the same `.wrangler/state` that `next dev` (through `initOpenNextCloudflareForDev()`) and `bun run preview` read?                                                                                                              | brief         | Phase 5 | Resolved: yes. `getPlatformProxy()` persists to `.wrangler/state/v3` by default; `scripts/db-migrate.mts` created a table there that a route under `bun run dev` listed (B8), and `dev` and `preview` already share that folder (B7)                                                                                                                                                                                                                                                                              |
| 9   | Losing the state bucket: R2 has no object versioning, so a deleted or corrupted state means importing every resource again. Mitigation: phase 2 documents the recovery, the `import` blocks stay in the code so a re-import is one command, and only the token can reach the bucket. | audit         | Phase 2 | Resolved: the recovery is in `docs/DEPLOYMENT.md` (Losing the state); the zone's `import` blocks stay in the code from phase 3                                                                                                                                                                                                                                                                                                                                                                                    |
| 10  | B2 and the passphrase half of B3 need a plan against the real state, which phase 2 didn't run locally.                                                                                                                                                                               | phase 2       | Phase 3 | Deferred: checked in phase 3's first local plan (its TDD checklist)                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 11  | `prevent_destroy` guards only a resource whose block is still in the code: with the KV block removed, a plan exits 0 with "1 to destroy", so B2 doesn't hold as written.                                                                                                             | phase 3       | Phase 3 | Resolved: a CI guard fails the deploy before the apply on any delete or replace (B11), added to phase 3 by the owner                                                                                                                                                                                                                                                                                                                                                                                              |

## Phase 1: Record the Drizzle and OpenTofu decisions ✅

> Skills: none

**Description:** Writes the two decision records and the doc changes they imply, so the phases after it implement accepted decisions. Docs only.

**To-do:**

- [x] Write the Drizzle record: drizzle-kit and `drizzle-orm/d1`; schema in `src/shared/db/schema/`, queries in each slice's adapters; the conventions (id type, timestamps, `snake_case` names, deletes cascading from the owner) as plan 03 will build them; local apply with `migrate()` through `getPlatformProxy()`, tests the same, remote with `drizzle-kit migrate` (`d1-http`); never Wrangler's `d1 migrations` commands; every migration works with the code already running; alternatives (plain SQL with Wrangler, Kysely)
- [x] Write the OpenTofu record: OpenTofu over Terraform (licence, state encryption), state in `kode-tofu-state` (R2, EU) through the S3 backend, encrypted; what it manages and what Wrangler keeps; `prevent_destroy`; CI applies on every deploy, and an `import` is planned locally until it shows no changes before it is pushed; the downloads it adds to CI (the proto plugin from its pinned GitHub URL, OpenTofu itself, and the providers `tofu init` fetches, pinned by `.terraform.lock.hcl`) as an exception to [0001](../../../docs/decisions/0001-self-host-everything.md), which `PRE_PR_REVIEW.md` requires; alternatives (Wrangler's automatic provisioning, Terraform, Pulumi, Alchemy)
- [x] Add both to `docs/decisions/README.md` as `Proposed`, and ask the user to accept them
- [x] `AGENTS.md` Cloudflare section: replace "Infrastructure is `wrangler.jsonc` only" with the split between `infra/` and `wrangler.jsonc`
- [x] `docs/ARCHITECTURE.md`: open decision 3 points at the Drizzle record (the stats shape follows in plan 03)

**Verify:**

- [x] `bun run qa` passes; the user has accepted both records.

## Phase 2: Create the D1, KV and R2 resources with OpenTofu ✅

> Skills: none

**Description:** Bootstraps OpenTofu (state bucket by hand, then code) and creates the three app resources from CI. Nothing binds them yet, so the app is unchanged.

**Outside-in TDD checklist:**

- [x] Manual (B1, B2, B3, B4; B2 and the passphrase half of B3 deferred to phase 3, B1 proved by the next deploy): a second `tofu plan` shows no changes; a plan with a resource removed fails on `prevent_destroy`; the state object in R2 is ciphertext; `wrangler d1 info kode`, the KV namespace and the R2 bucket show the EU jurisdiction
- [x] CI (B10): an unformatted file fails the QA job

**To-do:**

- [x] Resolve risks 2–4 and record the answers in the plan
- [x] Pin OpenTofu in `.prototools` through the appthrust plugin, its locator pinned to a commit (risk 1); proto 0.63 applies a third-party plugin only from a trusted `.prototools`, so `scripts/worktree-setup.sh` trusts the file (CI always does); `proto install` then brings it to CI and to `scripts/worktree-setup.sh` with no other change, so keep that script installing what CI installs
- [x] Ask the user to create `kode-tofu-state` (EU) with one documented `wrangler r2 bucket create` command, its R2 S3 credentials, the passphrase, and the token permissions; add the secrets to the `production` environment
- [x] `infra/`: `versions.tf` (OpenTofu and provider pins), `backend.tf` (S3 backend on R2, encryption enforced), `variables.tf` (account id, zone name), `storage.tf` (D1, KV, R2 with `prevent_destroy`), `outputs.tf` (ids); commit `.terraform.lock.hcl`; ignore `.terraform/`
- [x] CI: QA job runs `tofu fmt -check` and `tofu validate` (no backend, no secrets); deploy job runs `tofu init` and `tofu apply -auto-approve` before the Worker deploy
- [x] `docs/DEPLOYMENT.md`: the bootstrap (state bucket, credentials, passphrase, token permissions), running OpenTofu locally, and recovering from a lost state (risk 9)

**Verify:**

- [x] `bun run qa` passes; the deploy creates the resources; B1–B4 hold (run 46609068456, attempt 2; the first attempt failed downloading OpenTofu, a one-off: the release checksum matches).

## Phase 3: Import the zone setup into OpenTofu ✅

> Skills: none

**Description:** Brings the existing `www` record, redirect rule and zone settings under OpenTofu without changing them, and replaces their manual steps in `DEPLOYMENT.md`.

**Outside-in TDD checklist:**

- [x] Manual (B2 and the passphrase half of B3, deferred from phase 2): with the state, a plan with a storage resource removed fails on `prevent_destroy`, and a plan with a wrong `TF_VAR_state_passphrase` fails to read the state; revert both
- [x] Manual (B5): `tofu plan` shows no changes after the import; `curl` checks the live redirects, TLS and HSTS before and after the deploy

**To-do:**

- [x] Record the live values first (dashboard or API): the `www` record, the redirect rule's expression and target, and each setting
- [x] `infra/zone.tf`: `import` blocks and resources for the `www` AAAA record, the redirect ruleset, and the Always Use HTTPS, minimum TLS and `security_header` (HSTS and No-Sniff) settings
- [x] Iterate with `tofu plan` locally until it shows no changes (risk 5); apply nothing and push nothing in `zone.tf` before that
- [x] `docs/DEPLOYMENT.md`: replace the manual zone steps with "managed in `infra/zone.tf`"; keep the bootstrap only; note that the Custom Domains' DNS records belong to Wrangler
- [x] CI guard (B11, open question 11): the deploy job saves the plan, and a check of `tofu show -json` fails it before the apply when any resource would be deleted or replaced

**Verify:**

- [x] `bun run qa` passes; the deploy's apply changes nothing; B5 holds.

## Phase 4: Bind D1, KV and R2 to the app ✅

> Skills: none

**Description:** Adds the bindings to `wrangler.jsonc` with the ids from `tofu output`, regenerates the types, and checks in CI that the ids match.

**Outside-in TDD checklist:**

- [x] Unit test (B6): the pure comparison of `tofu output` and the bindings in `wrangler.jsonc`: matching ids pass, a different id or a missing binding fails, with the binding named
- [x] Manual (B7): under `bun run dev` and `bun run preview`, a throwaway route handler or script reads and writes each binding (removed before committing)

**To-do:**

- [x] `wrangler.jsonc`: `d1_databases` (`DB`, `kode`), `kv_namespaces` (`LINKS`), `r2_buckets` (`UPLOADS`, `kode-uploads`, `jurisdiction: "eu"`), ids from `tofu output`
- [x] `rm -rf .open-next && bun run cf-typegen`, and check the diff of `cloudflare-env.d.ts` doesn't mention `.open-next`
- [x] `scripts/check-binding-ids.mts` (`.mts` like `check-tofu-plan.mts`), run with Node in the deploy job after `tofu apply`: reads `tofu output -json` and `wrangler.jsonc` and fails on a mismatch, through the tested comparison
- [x] `docs/ARCHITECTURE.md` "Where the code is today": the bindings exist

**Verify:**

- [x] `bun run qa` passes; the deploy runs the check and passes; B7 holds (run 46664670851: the apply changed nothing, then `check-binding-ids.mts` passed and the Worker deployed).

## Phase 5: Set up the Drizzle migrations pipeline

> Skills: none

**Description:** Installs Drizzle, adds the empty schema index and the three apply paths, and wires them into `dev`, `preview` and the deploy job. Plan 03 adds the conventions and the test helper on top.

**Outside-in TDD checklist:**

- [x] Manual (B8): with a throwaway table, `db:generate` writes a migration, `db:migrate` applies it to the local D1, a second run applies nothing, and `bun run dev` sees the table; then drop the throwaway (never commit it)
- [ ] CI (B9): the deploy job runs apply, migrations, deploy in that order (risk 7: nothing to migrate yet)

**To-do:**

- [x] Resolve risks 6 and 8 and record the answers in the plan
- [x] `bun add drizzle-orm` and `bun add -d drizzle-kit`, versions pinned together
- [x] `drizzle.config.ts` (dialect `sqlite`, driver `d1-http` for the remote, schema `src/shared/db/schema/index.ts`, out `migrations/`) and an empty `src/shared/db/schema/index.ts`
- [x] `db:generate` and `db:migrate` scripts, run with Node (`node scripts/db-migrate.mts`, `.mts` like the other scripts); `db:migrate` opens the local D1 with `getPlatformProxy()` and runs `migrate()`; `dev`, `preview` and `scripts/check-hosts.sh` run it first
- [x] Deploy job: `drizzle-kit migrate` between `tofu apply` and the Worker deploy, with the account id, database id and token from secrets
- [x] `docs/FOOTGUNS.md`: never run `wrangler d1 migrations` on this database (it keeps its own table and would rerun everything)
- [x] `docs/PRE_PR_REVIEW.md`: a migration must work with the code already running, and an applied migration is never edited

**Verify:**

- [ ] `bun run qa` and `bun run check:hosts` pass; B8 holds; the deploy job runs the three steps in order.

## Next step

Phase 5: set up the Drizzle migrations pipeline. Every to-do is done and `bun run qa` and `bun run check:hosts` pass; what's left is proved by the deploy after the phase's pull request merges: B9 and the Verify item (the job runs apply, migrations and deploy in that order, and the migrate step creates `__drizzle_migrations` in the remote D1, which also confirms risk 6). Then tick them, mark the phase ✅, tick the plan on `board.md` and suggest plan 03.
