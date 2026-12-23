## Why

The gallery inventory app needs proper double-entry bookkeeping: every sale split into the gallery's commission, the
artist's share, sales tax, the card surcharge and the processing fee, with payouts, artist payments and refunds on top.
The owner wants the ledger reusable outside the gallery and outside Terrestrial Core, as its own MIT npm package. A
search of npm (2026-12-23, `~/.cache/ledger-research/report.md`) found no package to adopt: the mature ones need their
own database or server (medici → MongoDB, TigerBeetle and Formance → separate servers) and the storage-agnostic
TypeScript ones are first releases from 2026 by single maintainers that each miss a requirement.

## What Changes

- New package `@terrestrialorigin/ledger` (MIT, Node 24+ and current browsers, one runtime dependency: `zod`).
- **Accounts:** a host-defined chart of accounts (code, name, type, contra flag, active flag), created idempotently from
  a template; the type of an account never changes once defined.
- **Journal entries:** balanced (per currency), integer minor units with ISO 4217 codes, calendar-day dates, optional
  sub-account keys on lines (e.g. one artist inside "Due to artists"), host references. Append-only.
- **Idempotent posting** on the caller's source key: the same key and payload returns the original entry; the same key
  with a different payload is refused.
- **Reversals** that mirror a mistaken entry exactly, at most one per entry; business events such as refunds are new
  entries, not reversals.
- **Reports as JSON:** trial balance, account statement (with running balance, optionally per sub-account), sub-account
  balances, balance sheet and income statement, per currency, versioned shapes.
- **Storage port:** two narrow interfaces the host implements on its own data layer (accounts; journal), a shipped
  in-memory store, and a store contract (plain async checks) every host adapter can run in its own test runner.
- Seams for the clock and id generation; nothing reads the environment, network or file system.

## Capabilities

### New Capabilities
- `ledger-accounts`: the chart of accounts — definition, validation, idempotent creation from a template, normal side.
- `ledger-journal`: journal entries — validation, balancing, idempotent posting, reversals, append-only.
- `ledger-reports`: the JSON reports and their shapes.
- `ledger-storage`: the storage interfaces, their guarantees, the in-memory store and the store contract.

### Modified Capabilities
- None (new repository).

## Impact

- New repo `/home/user/Documents/Dev/ledger`, branch `feature/add-double-entry-ledger`; published to npm as
  `@terrestrialorigin/ledger` by the owner when the change is done.
- No change to other repos in this change. A later gallery inventory change (`add-bookkeeping`, after
  `add-square-sync`) adds the gallery's chart of accounts (commission income, due to artists, sales tax payable, card
  surcharge income, card processing fees, processor clearing, bank, inventory, cost of goods sold and the rest of the
  research's default chart), the storage adapter on TC items, and the posting rules that split each sale from what
  Square reports (tax, surcharge, processing fee, refunds, payouts).
