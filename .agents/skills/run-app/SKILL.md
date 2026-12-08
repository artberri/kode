---
name: run-app
description: >-
    See the running app the way a person does: start `bun run dev` or `bun run preview`, drive its
    pages in a headless Chrome to the state that matters (a form posted, a limit hit, signed in) and
    screenshot them at phone and desktop widths into one folder with an index.html to review. Use
    whenever a change to how the UI looks needs a screenshot, a check needs the real page in a browser
    (headers, cookies, a CSP error, a flow on the Worker), or the user asks to run, open, see or
    screenshot the app.
---

# Run the app

`bun run screenshots` (`scripts/browser/shoot.mts`, on `playwright-core` and the Chrome installed
on the machine, or `CHROME_PATH`) shoots pages and flows into one **run folder**: a PNG per state and
width, and an `index.html` that puts each state's widths side by side with the page errors the run
saw. `bun run screenshots -- --help` lists its options.

## 1. Start one server

| Target    | Start                                                               | Use it for                                                                                                                                                        |
| --------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dev`     | `bun run dev`                                                       | How a page looks: layout, copy, a wrap                                                                                                                            |
| `preview` | `bun run preview -- --port <port> --infer-origin-from-routes=false` | The real Worker on `workerd`: bindings, headers, cookies, caching, CSP errors, and anything [PRE_PR_REVIEW.md](../../../docs/PRE_PR_REVIEW.md) sends to `preview` |

Start it in the background and poll its port until a page answers `200`. Both move to a free port
when theirs is taken: read the port from the server's output and pass it as `--port`. Without
`--infer-origin-from-routes=false`, the preview answers every host as `kode.eus` and the dashboard
never shows. Run one server at a time, and stop it when the run is done through its background
task (`TaskStop` on the task id printed when it started): a preview is Wrangler plus several
`workerd` processes, and killing the port's listener leaves the rest running on other ports.
The run is stopped when `lsof -nP -iTCP -sTCP:LISTEN` lists nothing you started.

## 2. Shoot

- **Pages as they load:** `bun run screenshots -- [--target preview --port <port>] / app:/hasi-saioa`.
  A bare path is the site (`kode.eus`), `app:` the dashboard (`app.kode.eus`).
- **A state behind a flow:** write a flow file in the scratchpad whose default export drives the page
  and calls `shot(name)` at each state to see, and pass its path. It gets `{ page, go, shot, url }`
  (the `Flow` type in `shoot.mts`); `page` is Playwright's.
  [scripts/browser/flows/sign-up.mts](../../../scripts/browser/flows/sign-up.mts) signs up from the
  form to the dashboard: start from it.

Pass `--out <scratchpad>/<name>` so the run lands in the scratchpad; the default is a new folder in
the system's temp folder. Paths and flows run in the order given, on one page, so a flow continues
from wherever the one before it left the browser.

## 3. Look, then hand over

Read the PNGs yourself first: a wrap, a cut-off label, a misleading icon, the wrong state. Then give
the user the **full path to the run's `index.html`**, which the script prints last, and say what each
state shows. The page lists the app's console errors and uncaught
exceptions, each once with its count; those of Next's dev tools, which only `dev` loads and the
policy blocks, are counted apart. Treat every error the page lists as a finding, a hydration
mismatch on `dev` included: production React doesn't report one, so `dev` is the only place it
shows.

## What the app does in a browser

- **Turnstile** runs with Cloudflare's test keys locally (`.dev.vars`): it passes on its own, unseen,
  and a post waits for its token. The page loads its script from `challenges.cloudflare.com`, so a
  run needs the network.
- **Emails** aren't sent locally: the server writes each to `.wrangler/tmp/email/**/email-text/*.txt`,
  where a flow reads the sign-in code (as the example does).
- **Rate limits** apply: 5 email requests a minute from one IP, 3 in 15 minutes and 10 a day for one
  address, 20 codes a minute from one IP. Locally every request shares one IP, so a flow that posts
  more waits a minute, and uses a new address each time.
- **Fill fields through Playwright** (`getByLabel(...).fill`, `getByRole(...).click`): React's
  controlled inputs ignore a value set from `evaluate`.
- **The preview's cookies:** it is plain HTTP on the production host names, so the script maps
  `kode.eus` and `app.kode.eus` to `127.0.0.1` and takes `Secure` off the cookies it sets, there only.
  The page's requests go through Node to `127.0.0.1` with the original `Host`, never to production.
- Next's **dev indicator** shows bottom-left on `dev`; it isn't part of the page.
