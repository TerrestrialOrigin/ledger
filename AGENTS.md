# Ledger — agent guide

`@terrestrialorigin/ledger` is a small, MIT-licensed double-entry bookkeeping library in TypeScript: accounts, balanced
journal entries, reversals and reports as JSON. It is ledger code only: no UI, no database, no server, and no
dependency on Terrestrial Core. The host app (first: the gallery inventory app) stores entries through its own data
layer, behind the library's storage interface.

## Ground rules

- **Licence.** MIT. Every dependency must be MIT-compatible (MIT, ISC, BSD-2/3, Apache-2.0); no GPL, AGPL, BUSL, SSPL or
  source-available packages. Keep runtime dependencies to the minimum (today: `zod` for validating input at the
  boundary).
- **Money** is an integer in the currency's minor unit plus an ISO 4217 code, never a float. A journal entry balances in
  every currency it touches.
- **The journal is append-only.** An entry is never edited or deleted; a correction is a reversing entry. Posting is
  idempotent on the caller's source key.
- **Storage-agnostic.** The library defines the storage interface and ships an in-memory implementation for tests and
  small hosts; hosts bring their own (Postgres, SQLite, a TC app's items). Nothing in the core reads a clock, the
  network, the file system or the environment directly: those come in through seams.
- **Reports are plain JSON** (trial balance, account statement, balance sheet, income statement) that any page or
  spreadsheet can show. No formatting for display beyond what a JSON consumer needs.
- **No personal data.** Entries carry amounts, accounts, dates, a description and references; never names, contact or
  bank details of buyers or artists. Hosts reference their own records by id.
- **Planning goes through OpenSpec** (`openspec/`, `/opsx:*` commands): a feature branch off `develop`, artifacts first,
  then apply, verify, and one test run.
- **Shared machine.** Other agents and projects run on this machine. Never kill processes by broad name match.

## Commands

| Command | What it does |
|---|---|
| `npm run build` | Compiles `src/` to `dist/` |
| `npm run typecheck` | Type-checks the source and the tests |
| `npm run lint` | ESLint with type information |
| `npm run test:unit` | Vitest unit tests (`src/**/*.test.ts`) |
| `npm run test:integration` | Vitest tests of the built package through its public entry (`test/integration/`) |
| `npm run validate` | All of the above, in order, stopping at the first failure |

## Modern Web Guidance

This project uses [Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance) (MWG). Baseline target:
**`widely`** (set in `.mwgrc`, where telemetry is off). The library has no front end today; it runs in browsers as
well as Node, so browser-facing code (dates, number formatting, anything touching the DOM) follows the guides.

For any task that writes or changes HTML, CSS or browser-side JS/TS (or touches accessibility, Core Web Vitals, forms or
front-end security), before writing code:

1. **Search:** `npx -y modern-web-guidance@latest search "<2–5 word generic query>"`, once per capability.
2. **Retrieve:** `npx -y modern-web-guidance@latest retrieve "<id>[,<id>]"` for the matching guides plus the broader
   discipline guide (`html`, `css`, `js`, `forms`, `accessibility`, `performance` or `security`). Read saved temp files
   in full.
3. **Implement** following the guides, including fallbacks for features above the Baseline target.
4. **Verify** the code against the guides and name them in the summary. A change's `design.md` lists the guide ids
   consulted under Decisions.

**Major rework → ask the user first.** If following a guide would mean rewriting working code outside the task's
scope, replacing a library or pattern in use, changing a public API, an unrequested visible redesign, or roughly
doubling the change, stop and ask before doing it. Finish the in-scope work meanwhile.
