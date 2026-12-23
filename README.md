# @terrestrialorigin/ledger

A small double-entry bookkeeping library for TypeScript and JavaScript: a chart of accounts, balanced journal entries,
reversals, idempotent posting and reports as JSON (trial balance, account statement, balance sheet, income statement).

- **Ledger code only.** No UI, no database and no server: your app stores entries through the library's storage
  interface (an in-memory store is included).
- **Exact money.** Amounts are integers in the currency's minor unit (cents) with an ISO 4217 code.
- **Append-only.** Entries are never edited; corrections are reversing entries.
- **Runs anywhere** modern JavaScript runs: Node 24+ and current browsers.

Status: in development; not yet published.

## Licence

MIT — see [LICENSE](LICENSE).
