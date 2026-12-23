## Context

A new repository with no code yet. The first host is the gallery inventory app (Terrestrial Core on Supabase), which
will store the ledger through its own data layer and post entries from its sales and from what Square reports; other
hosts may use Postgres, SQLite or memory. Research, package comparison and a worked gallery example with numbers are in
`~/.cache/ledger-research/report.md` (2026-12-23). Accounting background: a consignment gallery is an agent, so a sale
books commission income and a liability "Due to artists", not the full price as revenue; sales tax is a liability;
the card processor's fee is an expense; corrections are reversing entries.

## Goals / Non-Goals

**Goals:**
- Exact, balanced, append-only bookkeeping that a host cannot corrupt through the library's API.
- Safe to call twice: every posting is idempotent on a caller-chosen source key.
- Storage-agnostic, with a contract that proves a host's store keeps the guarantees.
- Reports any page or spreadsheet can show: plain JSON with minor units and currency codes.
- Small: one runtime dependency, works in Node 24+ and current browsers.

**Non-Goals:**
- A user interface, formatting for display, CSV/XLSX export, PDF.
- Foreign exchange, multi-currency conversion or revaluation (entries balance per currency).
- Period closing, closing entries, lock dates, budgets, tax computation, invoices, payroll.
- Balance snapshots or aggregate caches (reports page through entries; enough for a small business; a later change can
  add a host-side snapshot port).
- The gallery's chart of accounts and posting rules (the gallery app's `add-bookkeeping` change).

## Decisions

### D1. Module layout

```
src/
  index.ts                     public API (the only entry point)
  common/                      problem type, text rules, calendar days, money amounts
  accounts/                    Account type, schema, normal side, template comparison
  journal/                     entry types and schemas, balance check, same-posting comparison, reversal builder
  ledger/                      Ledger service (define accounts, post, reverse, reports) and its dependencies
  reports/                     pure report builders over accounts and entries, report shapes
  storage/                     store interfaces, in-memory store, store contract
```
Each function does one thing; the `Ledger` service is a thin coordinator over pure modules.

### D2. Money and currencies

A line's amount is a positive safe integer in the currency's minor unit (`amountMinor`), with a side (`debit` or
`credit`) and an ISO 4217 code (`^[A-Z]{3}$`). Floats, zero, negatives and unsafe integers are refused. Sums are checked
to stay safe integers (problem `amountOverflow`). The library needs no table of currency decimals: it never formats;
reports carry minor units and the code, and the host formats. `number`, not `bigint`, so reports are plain JSON.

### D3. Accounts

`Account { code, name, type, contra, active, description? }`:
- `type`: `asset`, `liability`, `equity`, `income` or `expense`. Normal side: debit for asset and expense, credit for
  liability, equity and income; `contra: true` flips it (accumulated depreciation, owner's drawings, sales returns).
- `code`: `^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$` (so never `__proto__`); `name` 1–120 characters, NFC, no control
  characters; `description` up to 500.
- `ensureAccounts(template)` creates the accounts that do not exist and never overwrites existing ones; it returns
  `created`, `unchanged` and `differs` (same code, other name or description), and refuses a template whose `type` or
  `contra` differs from an existing account (problem `accountTypeChange`): a type never changes, because every report
  would silently move history.
- `updateAccount(code, { name?, description?, active? })` changes only those fields. An inactive account takes no new
  postings (problem `inactiveAccount`) but stays in reports. Accounts are never deleted.
- A chart holds at most 2,000 accounts (`listAccounts` is bounded).

### D4. Journal entries

Input: `{ sourceKey, date, description, lines, references? }`.
- `sourceKey`: 1–200 printable characters, chosen by the host (e.g. `square:payment:<id>`).
- `date`: a calendar day `YYYY-MM-DD` that exists (the host's local business day; the library does no time-zone math).
- `description`: 0–500 characters, NFC, no control characters.
- `lines`: 2–200 lines of `{ accountCode, side, amountMinor, currency, subaccount?, memo? }`. `subaccount` is an opaque
  key of up to 100 characters (`^[A-Za-z0-9][A-Za-z0-9:._-]{0,99}$`) that splits one account by something the host
  tracks, such as `artist:<uuid>` inside "Due to artists"; `memo` up to 200 characters.
- `references`: up to 20 `key → value` pairs (key `^[a-zA-Z][a-zA-Z0-9_]{0,39}$`, value up to 200 characters) linking
  the entry to host records (`saleId`, `squarePaymentId`).
- Rules: every account exists and is active; for every currency in the entry, debits equal credits (problem
  `unbalanced` with the currency and the difference).
- Stored entry adds `id` (id seam), `postedAt` (clock seam, ISO 8601 instant) and, for a reversal, `reversesEntryId`.

### D5. Results and problems

Expected refusals are values, not exceptions: `PostResult = { ok: true, status: 'posted' | 'duplicate', entry } |
{ ok: false, problems }` where a problem is `{ code, message, path? }` (codes: `invalidInput`, `unknownAccount`,
`inactiveAccount`, `unbalanced`, `amountOverflow`, `sourceKeyConflict`, `entryNotFound`, `alreadyReversed`,
`cannotReverseReversal`, `accountTypeChange`). A store failure is not a refusal: its rejection propagates unchanged, so
"broken" never looks like "empty" or "refused".

### D6. Idempotent posting

`post(input)` validates, then asks the store to append. The store guarantees one entry per `sourceKey` (a host's
unique index). When the key exists, the ledger compares the stored payload with the new one (date, description,
references and lines in order): the same → `{ ok: true, status: 'duplicate', entry: <the original> }`; different →
`sourceKeyConflict`. Runs twice? The second call returns the original. Crashes halfway? An append is one atomic write;
before it nothing is stored, after it a retry is a duplicate. Interleaves? Two concurrent posts with one key: the
store's unique index admits one; the other sees the duplicate and compares.

### D7. Reversals

`reverse(entryId, { sourceKey, date, description })` posts the exact mirror of an entry (every side swapped, same
amounts, accounts, currencies and sub-accounts) with `reversesEntryId`. At most one reversal per entry (the store's
unique index on `reversesEntryId`; problem `alreadyReversed`); a reversal cannot itself be reversed (post a new entry
instead). A reversal may touch accounts deactivated since the original, so mistakes can always be undone. "Reversed" is
derived (an entry is reversed when a reversal points to it); nothing is ever flagged in place. A refund is a business
event, not a reversal: the host posts it as a new entry (the processor keeps its fee, so a mirror would be wrong).

### D8. Storage ports

```ts
interface AccountStore {
  listAccounts(): Promise<readonly Account[]>;
  createAccounts(accounts: readonly Account[]): Promise<{ created: readonly string[] }>; // insert-if-absent by code, one transaction
  updateAccount(account: Account): Promise<void>;
}
interface JournalStore {
  appendEntry(entry: JournalEntry): Promise<AppendOutcome>;
  // { status: 'created' } | { status: 'duplicateSourceKey', existing } | { status: 'alreadyReversed', existing }
  findEntryById(id: string): Promise<JournalEntry | undefined>;
  findEntryBySourceKey(sourceKey: string): Promise<JournalEntry | undefined>;
  listEntries(query: EntryQuery): Promise<EntryPage>; // { fromDate?, toDate?, accountCode?, cursor?, limit 1–1000 }
}
```
Guarantees a host store must keep (and the contract checks): unique `sourceKey`; unique `reversesEntryId`; entries are
never updated or deleted; `listEntries` is ordered by date, then `postedAt`, then `id`, filters by date range and by
account (an entry with any line on it), pages with an opaque cursor and never returns more than `limit`.
`createMemoryLedgerStore()` implements both interfaces for tests and small hosts. Everything the ledger reads back
from a store is parsed with the same schemas as input (validate at the boundary: a host's store is outside the
library).

### D9. Store contract

`ledgerStoreContract(makeStores)` returns a list of `{ name, run(): Promise<void> }` checks that throw on a violation,
with no test-runner dependency, so a host runs them in Vitest, Jest or anything else against its real adapter. The
shipped memory store passes them in this repo's own tests (the contract proves itself red against a deliberately broken
store).

### D10. Reports

Built by pure functions from accounts and entries; the `Ledger` pages through `listEntries` (500 per page) until the
store reports no next page, so a report is complete or the call fails, never silently truncated. Every report has
`{ report, schemaVersion: 1, generatedAt, ... }` and one section per currency. Balances are signed on the account's
normal side (positive = normal).
- `trialBalance({ asOf })`: per account with activity, its net balance in the debit or credit column; totals and
  `balanced`.
- `accountStatement({ accountCode, fromDate, toDate, subaccount? })`: opening balance, each line (entry id, date,
  description, source key, side, amount, sub-account, references, running balance), closing balance.
- `subaccountBalances({ accountCode, asOf })`: balance per sub-account (lines without one under `null`), e.g. what each
  artist is owed.
- `incomeStatement({ fromDate, toDate })`: income and expense rows, totals, net income.
- `balanceSheet({ asOf })`: assets, liabilities and equity rows, current earnings (income minus expense through
  `asOf`, as there is no period closing), totals and `balanced` (assets = liabilities + equity + current earnings).
  Contra accounts reduce their section's total.
Accumulation uses `Map`, never plain objects keyed by host strings.

### D11. Seams and defaults

`createLedger({ accounts, journal, clock?, ids? })`: `clock.now()` returns an ISO 8601 instant (default: system time);
`ids.newId()` returns an id (default: `globalThis.crypto.randomUUID()`, available in Node 24 and Baseline-widely in
browsers). Tests inject fixed ones. No module-level mutable state.

### D12. Dependencies and tooling

- Runtime: `zod` 4.6.7 (MIT), pinned exactly, for every boundary schema.
- Development: TypeScript 6.0.3 (TypeScript 7.1 exists, but typescript-eslint 8.77 supports `<6.1.0`), ESLint 10 with
  type-aware strict rules, Vitest 5. ESM only, `sideEffects: false`, declaration files.
- Publishing: the owner runs `npm publish`; npm provenance needs a CI build and is a later step.

### D13. Modern Web Guidance

Baseline target `widely` (`.mwgrc`). The library has no HTML, CSS or DOM code, so no guide applies; it relies only on
`crypto.randomUUID` and plain strings for dates, both Baseline widely available.

### D14. Test Strategy

- **Unit (Vitest, `src/**/*.test.ts`):** every rule of D2–D10 through the pure modules and through the `Ledger` with
  the memory store and fixed clock and ids: validation problems, balancing per currency, idempotency (same and different
  payload), reversals (mirror, once, not of a reversal, inactive accounts), account templates, each report's numbers.
- **Integration (`test/integration/`):** imports the built package by its name (`@terrestrialorigin/ledger`, the
  public entry only, no mocks) and runs the research's gallery scenario end to end (consigned sale with tax, surcharge
  and fee; the fee arriving later; payout; artist payment; full and partial refund; gallery-owned sale with cost of
  goods; tax remittance), checking every report against the worked numbers; and runs the store contract against the
  memory store and proves it red against a broken store.
- **E2E:** none; there is no user interface.
- Mutation check by inspection (test-plan.md).

### As built (2026-12-23)

Accepted refinements found while implementing (verify, 2026-12-23):
1. `references` refuses a `__proto__` key explicitly (zod 4.6.7 drops it from records silently).
2. Report calls validate their queries, so they return `{ ok: true, report } | { ok: false, problems }` like posting.
3. A reversal also copies the original's references and line memos, besides mirroring the lines.
4. Optional fields accept `undefined`, never `null` (README).
5. Extra exported errors: `LedgerStoreDataError` (invalid stored data, an over-limit, out-of-range, out-of-order or
   repeated-cursor page), `LedgerSeamError` (an invalid clock or id value), `StoreContractViolation`.
6. `ensureAccounts` reports a code another caller created at the same moment as `unchanged` (insert-if-absent race).
7. The store contract creates entries with `crypto.randomUUID()` ids and needs `makeStores` to return empty stores for
   each check.
8. The income statement leaves out currency sections with no income or expense rows.

## User error scenarios

(The library's users are host developers; their users' mistakes arrive through them.)
- **Unbalanced entry** (a forgotten line): refused with `unbalanced`, the currency and the difference.
- **A typo in an account code / a retired account:** `unknownAccount` / `inactiveAccount` with the line's path.
- **The same sale posted twice** (a webhook retried, a double click): the second returns the original as `duplicate`.
- **A corrected amount posted under the old key:** `sourceKeyConflict`; the host reverses the old entry and posts the
  correction under a new key.
- **Reversing twice, or reversing a reversal:** `alreadyReversed` / `cannotReverseReversal`.
- **Amounts as decimals (10.5) or negative:** refused; amounts are minor units and the side carries the direction.
- **Impossible dates ("2026-02-30"), dates with times:** refused.
- **Changing an account's type in a later template:** `accountTypeChange`; existing names are reported, not overwritten.
- **A report over an empty ledger:** a valid report with no rows, never an error.

## Security analysis

Threats and mitigations (recorded in `ThreatModel.md`):
- **Ledger tampering through the API** (editing or deleting history): no update or delete exists; corrections are
  reversals; the store contract checks that hosts cannot update through the port. Hosts also deny UPDATE/DELETE in their
  database (their responsibility, stated in the README).
- **Double posting** (replayed webhooks, retries): idempotency on `sourceKey`, unique in the store.
- **Malformed or hostile input** (huge strings, thousands of lines, floats, unsafe integers, prototype keys): schemas
  with size caps, safe-integer checks, code patterns that exclude `__proto__`, `Map`-based accumulation.
- **Tampered store data** (a host table edited outside the library): everything read back is re-validated; an invalid
  stored entry fails the call loudly instead of producing a wrong report.
- **Injection downstream:** descriptions, memos and references are untrusted text in the JSON; the README tells hosts to
  escape them in HTML and to guard spreadsheet exports against formula injection (`=`, `+`, `-`, `@` prefixes).
- **Personal data (GDPR):** the library stores no names, contact or bank details; hosts reference people only by
  opaque ids (`subaccount`, `references`), so erasing a person in the host leaves pseudonymous bookkeeping records, which
  tax law requires keeping.
- **Supply chain:** one runtime dependency, pinned; `npm audit` clean at setup; no install scripts.

## API contract

The public API is the package's `index.ts` (D3–D11). The README documents it with an example; a later host change
depends on the published version only.

## Risks / Trade-offs

- [Reports page through every entry] → Fine for a small business (tens of thousands of entries); a snapshot port is a
  later change if a host outgrows it.
- [Line order matters for duplicate detection] → Hosts build entries deterministically from their records; documented.
- [No period locking] → A host can still post into a past date; the gallery's change decides whether it needs a lock
  date before release.

## Migration Plan

New package: build, verify, test, then the owner publishes `0.1.0`. No data to migrate.

## Open Questions

- None blocking. Three Square details (whether the surcharge appears in order totals, and the signs of payout entry and
  refund fee amounts) are for the gallery's `add-bookkeeping` change and need a sandbox check there.
