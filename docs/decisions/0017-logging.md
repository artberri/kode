# 0017: Log one line per command, with no personal data

**Status:** Accepted; its `Logger` port per slice is superseded by [0019](0019-layered-shared-modules.md)

Amended 2026-12-27: the app and redirect Workers turn off invocation logs, which Workers Logs writes by default and which can hold what this record says is never logged ([Cloudflare docs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/#fetch-request-data)).

## Context

KODE is about to store accounts and send sign-in emails, and until now it logs nothing of its own: Workers Logs is on (`observability.enabled` in `wrangler.jsonc`) but only records requests. When sign-in fails for someone, or an email provider starts refusing messages, there is no trace of which step failed or how often. Logs are also a classic leak: an email address, an IP, a sign-in link or a session id written to a log lives as long as the logs do, can be read by anyone with dashboard access, and would have to be listed on the privacy page. Errors alerting is a separate question, left to #50.

## Decision

- **Store:** Workers Logs, through `console`. No other service.
- **No invocation logs** on a Worker that answers requests (`observability.logs.invocation_logs: false` in `wrangler.jsonc` and `wrangler.redirect.jsonc`): Cloudflare would keep one line per request with its URL and headers, the IP address and user agent among them. The jobs Worker keeps them, since only its cron runs it.
- **What is logged:** every command (a use case that changes something) writes exactly one line when it ends: its event name, its outcome (the `status` of its result, or `error` when it throws) and how long it took. Queries write nothing, except what a status can't carry, such as a session found expired. Event names are `<slice>.<command_in_snake_case>`, such as `accounts.request_sign_in`.
- **How:** use cases run through `runCommand(name, fn)` from `@/shared/observability`, which writes the line. Extra detail a status can't carry (why a challenge failed, a provider's error code) goes through a slice's `Logger` port, whose real adapter calls the same `log`.
- **What a line may hold:** a closed list of fields: `event`, `outcome`, `durationMs`, `reason`, `code`, `count`, and `accountId`. There is no free-form field, so the type keeps out anything else. A thrown error is logged by its kind (`name`) only, never its message.
- **Never logged:** an email address, an IP, a user agent, a link token, a code, a session id, or any text a person typed.
- **The account's id:** every line written while a signed-in request runs carries it, from a request context on `AsyncLocalStorage` (`node:async_hooks`, which `workerd` provides through `nodejs_compat`; checked on `bun run preview`). It is a pseudonym: it links lines to an account only for someone who can also read the database, and it goes when Workers Logs expires the lines. The privacy page (#45) says so. Lines from signed-out requests and from jobs carry no id.
- **Levels:** a line whose outcome is `error` goes to `console.error`, the rest to `console.log`, so errors can be filtered and, later, alerted on.

## Alternatives considered

- **A line per step** (store read, email sent, session written). More detail, but several lines per request to read together, more to keep free of personal data, and more volume against the Workers Logs quota. One line per command, plus a `reason` where it matters, answers the questions we have.
- **A hosted error tracker** (Sentry and the like). Stack traces and grouping, but another processor holding request data, a third-party script or SDK against [0001](0001-self-host-everything.md), and another entry on the privacy page. Revisit with #50 if Workers Logs proves too thin.
- **A free-form logger** (`logger.info(message, data)`). Flexible, but nothing stops an email or a token from landing in a message or a data object; a closed type makes the safe thing the only thing.

## Consequences

- Each command needs no logging code of its own, and a new command is logged as soon as it runs through `runCommand`.
- A line is enough to count outcomes and spot slow commands, but not to replay what a person did; debugging an error starts from its kind and its command, not its message.
- Every use case result must carry a `status`, since that is the outcome `runCommand` logs.
- `AsyncLocalStorage` ties the request context to `nodejs_compat`; if `workerd` ever stopped carrying it across `await`s, the context would have to be passed explicitly from `runCommand`.
- A request that logs nothing of its own leaves no trace in Workers Logs, so its status and duration can't be looked up there afterwards.
- A new field in a log line is a decision: it needs a change to the closed type, where review sees it.
