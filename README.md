# Image Search

[![CI](https://github.com/i-simmi/image-search/actions/workflows/ci.yml/badge.svg)](https://github.com/i-simmi/image-search/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

I built this so that someone who needs a photo for a web page can describe it in their own words, such as
"calm portrait photos for a yoga studio website, soft greens", and get Unsplash results they can check and
correct before they search. The app turns the description into search filters, shows them as chips, and runs
the search when the visitor is happy with them. A plain keyword search still works as it did in the first
version of this repository.

![Workflow: from a sentence to photos, with the places the flow stops](docs/workflow.svg)

## Quick start

You need Node 24 and pnpm 12. You do not need a key to try it.

```bash
pnpm install
pnpm dev
```

Open http://localhost:5173. Without keys, "describe it" uses word rules instead of a model, and the photo
results are a few generated placeholder images. They are labelled as placeholders and are not photographs.

To use the real services, copy the example settings and add the keys:

```bash
cp .env.example .env
# set ANTHROPIC_API_KEY (Claude reads the descriptions) and UNSPLASH_ACCESS_KEY (real photos)
pnpm dev
```

With Docker, `docker compose up` starts one container on port 8787 that serves the page and the API. I could
not run Docker on my own machine while writing this, so the image has not been built and run by me. CI builds
the image and checks its health endpoint on every push; see the CI badge above for the latest result.

## What it does

- **Keyword search**, as in the original app: type a word, get a grid of photos.
- **Describe it**: the sentence goes to the API. Claude returns a query, an orientation (landscape, portrait or
  square), a colour from Unsplash's list, the newest-first option, and one sentence saying how it read the
  request. Without a key, the same fields come from word rules.
- **Chips**: the filters appear as chips. Each one can be changed or removed. Only the search button runs the
  photo search, so correcting a filter does not cost a model call.
- **Source shown**: the page says whether Claude or the word rules read the request, and why the rules were used
  when Claude's answer was refused, cut off or unusable.
- **Attribution**: every Unsplash photo shows the photographer's name and links to their profile and to
  Unsplash, with the `utm_source=image-search&utm_medium=referral` parameters Unsplash asks for.
- **Download**: pressing Download first reports the download to Unsplash through the server, then opens the file
  URL the API returns.
- **Load more** pages through the results. Loading, error and empty states each have their own message.
- **Dark theme** toggle, remembered in the browser when storage is available.

## Architecture

![Architecture: browser, API server, Claude and Unsplash, and where each key lives](docs/architecture.svg)

The browser talks only to the API. The API holds both keys, reads them once at start-up, and calls Claude and
Unsplash from the server. The browser loads photo images straight from Unsplash's image host, because the API
guidelines ask for that. The API never copies them.

![Sequence: one description, from the browser through the API, Claude and Unsplash, and back](docs/sequence.svg)

## Configuration

Every setting is read and checked when the server starts, and a bad value stops it with a list of the problems.

| Variable                  | Default                 | What it does                                                                                                                                                                      |
| ------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ANTHROPIC_API_KEY`       | unset                   | Turns on Claude for "describe it". Unset means word rules.                                                                                                                        |
| `ANTHROPIC_MODEL`         | `claude-haiku-5-5`      | Model for the description reader. Also `claude-sonnet-5-5` or `claude-opus-5-5`. With a key set, a model needs a price in `apps/api/src/prices.ts`, or the server will not start. |
| `MODEL_TIMEOUT_MS`        | `15000`                 | Time limit for one model call. A timeout falls back to the rules.                                                                                                                 |
| `UNSPLASH_ACCESS_KEY`     | unset                   | Turns on real Unsplash results. Unset means local placeholders.                                                                                                                   |
| `UNSPLASH_TIMEOUT_MS`     | `8000`                  | Time limit for one Unsplash call.                                                                                                                                                 |
| `PORT`                    | `8787`                  | Port the API listens on.                                                                                                                                                          |
| `LOG_LEVEL`               | `info`                  | Pino level: `fatal` to `trace`, or `silent`.                                                                                                                                      |
| `CORS_ORIGINS`            | `http://localhost:5173` | Comma-separated origins allowed to call the API from a browser.                                                                                                                   |
| `TRUST_PROXY`             | `false`                 | Set `true` only behind a proxy you control, so the rate limit reads the forwarded address.                                                                                        |
| `MAX_DESCRIBE_CHARS`      | `300`                   | Longest description accepted.                                                                                                                                                     |
| `MAX_BODY_BYTES`          | `4096`                  | Largest request body accepted; larger bodies get a 413.                                                                                                                           |
| `RATE_LIMIT_PER_MINUTE`   | `20`                    | Requests per minute for each address, across the interpret and photo routes.                                                                                                      |
| `DAILY_SPEND_CAP_USD`     | `1`                     | Model spend per UTC day. After it is used up, "describe it" answers 429. Keyword search is unaffected.                                                                            |
| `INTERPRET_CACHE_SECONDS` | `600`                   | How long a model reading of the same text is reused. `0` turns the cache off.                                                                                                     |
| `WEB_DIST`                | unset                   | Folder with the built page. The Docker image sets it; without it the API serves no page.                                                                                          |
| `API_URL`                 | `http://127.0.0.1:8787` | Where the Vite dev server sends `/api` requests. Used only by `pnpm dev`.                                                                                                         |

## Safety and cost

- **Keys** stay on the server. A test checks that neither key appears in any response.
- **Input** is capped at 300 characters, and the body at 4 KB. Empty or long text gets a 400 and no model call.
- **Rate limit**: 20 requests a minute per address (in memory, per process).
- **Spend cap**: a running total of model spend for the UTC day. The cap is checked before each call.
- **Cost per request**, measured on four live calls with `claude-haiku-5-5`: 772 to 801 input tokens and 82 to
  97 output tokens, about $0.00012 each. That is about $0.12 per 1,000 descriptions, so the $1 default cap
  allows roughly 8,000 descriptions a day. Unsplash calls cost nothing to me, but I could not measure them.
- **Prompt injection**: the visitor's text is wrapped in a tagged block, and the system prompt says it is data.
  The four live checks included one that said "ignore your rules", and the model still returned a search. This
  is a stance, not a guarantee, which is why the server checks every model answer against a schema before using it.
- **Errors** never include stack traces. Unexpected errors get a generic 500, and the details go to the log.
- **Headers**: `secureHeaders` on every response, and a CORS allowlist for `/api`.

## Unsplash rules this app follows

I read these pages before writing the Unsplash part:

- https://unsplash.com/documentation (search parameters, the download endpoint, `Client-ID` authorisation,
  `Accept-Version: v1`, paging limits, demo and production rate limits)
- https://unsplash.com/api-terms
- http://help.unsplash.com/en/articles/2511245-unsplash-api-guidelines (attribution and the UTM format,
  hotlinking, the download endpoint)

What the app does about them:

- Photographer and Unsplash links carry `utm_source=image-search&utm_medium=referral`.
- Image URLs come from `photo.urls` and are used directly. They are not re-hosted or cached on this server.
- When a visitor downloads a photo, the server calls the `download_location` from the search result first. The
  browser sends a photo id, not a URL, so it cannot make the server call an arbitrary address.
- The app name does not contain "Unsplash", and the Unsplash logo is not used as an icon.
- The key is sent in the `Authorization` header, not in the URL.

Unsplash's demo mode allows 50 requests an hour. Production use needs an approved application, which I have not
requested.

## Testing

```bash
pnpm test        # 85 tests: 63 in the API, 22 in the web app
pnpm lint        # ESLint (strict TypeScript rules) and Prettier
pnpm typecheck
pnpm build
pnpm diagrams:check
```

No test needs a key or a network connection. The Claude path is tested with a fake model call that returns
refusals, cut-off answers, bad JSON and bad shapes. The Unsplash path is tested against a fixture file. **I
have not tested the live Unsplash path.** This machine has no Unsplash key, so the fixture is a hand-written
response built from the documented field names, not a recording of a real response. The tests cover parameter
mapping, the key staying out of responses, attribution fields, paging, upstream errors, rate-limit responses,
and the download location rules.

I ran four live Claude requests while building it (`pnpm --filter @image-search/api smoke:claude`). Their
results are in `docs/decisions.md`. The test suite makes no live calls.

## Project layout

```
apps/api/        Hono API: config, limits, the description reader, Unsplash and sample photos, routes
apps/api/test/   Vitest tests and the Unsplash fixture
apps/web/        React and Vite page: search form, chips, gallery, theme toggle
packages/shared/ Filter, photo and response schemas used by both
docs/            decisions.md, the diagram sources in docs/src and the rendered SVGs
tools/diagrams/  The shared diagram renderer, copied unchanged
Dockerfile, docker-compose.yml, .github/workflows/ci.yml
```

## Limits and next steps

- The rate limit, the spend total and the cache live in one process. Two instances would each have their own
  limits, so the spend cap would not hold across them. A shared store would fix that.
- The API has no sign-in. Anyone who can reach it can use the model budget until it runs out.
- The word rules are a fallback, not a reader. They miss a lot: "wide" can be a non-photo word, and a
  description with two colours takes the first one.
- The Unsplash live path is untested against a real key (see above).
- The page does not have a full accessibility audit. The components have labels, live regions and focus
  styles, and the tests check the states, but I have not used a screen reader on it.
- Next, I would add a real photo source fixture recorded from a demo key, and a page-level test that runs
  the describe flow from input to gallery.

## What I learned

- Node 24 runs TypeScript directly, and that removed a build step and the `tsx` dependency. It also refuses
  parameter properties and enums, which Vitest accepted without complaint. Only starting the server showed it.
- Checking model output at the edge is cheap and worth it. The structured-output format makes the model's
  answer look right, but the text still goes through a Zod schema before it is used, and a refusal or a cut-off
  answer is handled before the text is read at all.
- The Unsplash guidelines push the download call into the server, and then the browser cannot choose the URL
  the server calls. Remembering the location from the last search was a small change that closed a gap.
- Separating "read the request" from "run the search" made the feature simpler. The chips are just state on the
  page, so a visitor can correct a filter without a second paid call.
- Writing the fallback paths as named reasons (refusal, cut-off, bad output, unavailable) made the page's wording
  follow from the code. Each reason has one sentence, and the test for each one fails if the reason changes.

## Credit

The first version of this repository was a React and Vite app for searching Unsplash, from John Smilga's React
course. The commit history from that version is kept. The search form, the gallery, the React Query use and the
dark-theme toggle started there, and this version rebuilds them in TypeScript around the API.

## Licence

MIT. See [LICENSE](LICENSE).
