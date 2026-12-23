# @terrestrialorigin/ledger

A small double-entry bookkeeping library for TypeScript and JavaScript: a chart of accounts, balanced journal entries,
reversals, idempotent posting and reports as JSON (trial balance, account statement, sub-account balances, balance
sheet, income statement).

- **Ledger code only.** No UI, no database and no server: your app stores entries through the library's storage
  interface (an in-memory store is included).
- **Exact money.** Amounts are integers in the currency's minor unit (cents) with an ISO 4217 code. Entries balance in
  every currency they touch.
- **Append-only.** Entries are never edited or deleted; corrections are reversing entries.
- **Safe to call twice.** Posting is idempotent on a source key you choose.
- **Runs anywhere** modern JavaScript runs: Node 24+ and current browsers. One runtime dependency (`zod`).

Status: in development; not yet published.

## Install

```sh
npm install @terrestrialorigin/ledger
```

ESM only, with type declarations.

## Example: a consignment gallery

```ts
import { createLedger, createMemoryLedgerStore } from '@terrestrialorigin/ledger';

const store = createMemoryLedgerStore(); // or your own store, see "Storage" below
const ledger = createLedger({ accounts: store, journal: store });

// 1. The chart of accounts. Safe to run at every start: existing accounts are never overwritten.
await ledger.ensureAccounts([
  { code: '1000', name: 'Bank — operating', type: 'asset' },
  { code: '1050', name: 'Card processor clearing', type: 'asset' },
  { code: '2100', name: 'Due to artists', type: 'liability' },
  { code: '2200', name: 'Sales tax payable', type: 'liability' },
  { code: '4000', name: 'Commission income', type: 'income' },
  { code: '4300', name: 'Card surcharge income', type: 'income' },
  { code: '6000', name: 'Card processing fees', type: 'expense' },
]);

// 2. A 1,000.00 consigned sale: 80.00 tax, 30.00 surcharge, 29.62 card fee, 40% commission.
const sale = await ledger.post({
  sourceKey: 'square:payment:P1', // your idempotency key: a retried webhook returns the same entry
  date: '2026-12-01', // the business day, YYYY-MM-DD
  description: 'Consigned sale paid by card',
  references: { saleId: 'sale-1' }, // ids of your own records, never personal data
  lines: [
    { accountCode: '1050', side: 'debit', amountMinor: 108038, currency: 'USD' },
    { accountCode: '6000', side: 'debit', amountMinor: 2962, currency: 'USD' },
    { accountCode: '2100', side: 'credit', amountMinor: 60000, currency: 'USD', subaccount: 'artist:7f3c…' },
    { accountCode: '4000', side: 'credit', amountMinor: 40000, currency: 'USD' },
    { accountCode: '4300', side: 'credit', amountMinor: 3000, currency: 'USD' },
    { accountCode: '2200', side: 'credit', amountMinor: 8000, currency: 'USD' },
  ],
});
if (!sale.ok) console.error(sale.problems); // e.g. [{ code: 'unbalanced', message: '…', path: ['lines'] }]

// 3. A refund is a business event: a new entry (the processor keeps its fee, so it is not a mirror).
await ledger.post({
  sourceKey: 'square:refund:R1',
  date: '2026-12-05',
  description: 'Full refund',
  lines: [
    { accountCode: '4000', side: 'debit', amountMinor: 40000, currency: 'USD' },
    { accountCode: '2100', side: 'debit', amountMinor: 60000, currency: 'USD', subaccount: 'artist:7f3c…' },
    { accountCode: '4300', side: 'debit', amountMinor: 3000, currency: 'USD' },
    { accountCode: '2200', side: 'debit', amountMinor: 8000, currency: 'USD' },
    { accountCode: '1050', side: 'credit', amountMinor: 111000, currency: 'USD' },
  ],
});

// 4. A mistake is corrected with a reversal: the exact mirror, at most once per entry.
const mistaken = await ledger.post({
  sourceKey: 'bank-fee:2026-12',
  date: '2026-12-31',
  lines: [
    { accountCode: '6000', side: 'debit', amountMinor: 1500, currency: 'USD' }, // wrong account
    { accountCode: '1000', side: 'credit', amountMinor: 1500, currency: 'USD' },
  ],
});
if (mistaken.ok) {
  await ledger.reverse(mistaken.entry.id, { sourceKey: 'bank-fee:2026-12:reversal', date: '2026-12-31' });
  // …then post the correct entry under a new source key.
}

// 5. Reports: plain JSON, one section per currency, amounts in minor units.
const trialBalance = await ledger.trialBalance({ asOf: '2026-12-31' });
const owedToArtists = await ledger.subaccountBalances({ accountCode: '2100', asOf: '2026-12-31' });
const statement = await ledger.accountStatement({ accountCode: '1050', fromDate: '2026-12-01', toDate: '2026-12-31' });
const income = await ledger.incomeStatement({ fromDate: '2026-12-01', toDate: '2026-12-31' });
const balanceSheet = await ledger.balanceSheet({ asOf: '2026-12-31' });
```

## API in short

| Call | Does |
|---|---|
| `createLedger({ accounts, journal, clock?, ids? })` | Wires your stores and the two seams. Defaults: system time (`toISOString()`), `crypto.randomUUID()`. |
| `ensureAccounts(template)` | Creates missing accounts; reports `created`, `unchanged` and `differs` (same code, other name or description, kept as is). A change of `type` or `contra` is refused (`accountTypeChange`). |
| `updateAccount(code, { name?, description?, active? })` | The only changes an account allows. Accounts are never deleted; an inactive account takes no new postings but stays in reports. |
| `post(entry)` | Validates, checks the balance per currency and the accounts, then appends. Same source key and payload: `status: 'duplicate'` with the original entry. Same key, other payload: `sourceKeyConflict`. |
| `reverse(entryId, { sourceKey, date, description? })` | Posts the mirror (sides swapped) with `reversesEntryId`. Allowed on accounts retired since; refused for a second reversal (`alreadyReversed`) or a reversal of a reversal (`cannotReverseReversal`). |
| `trialBalance`, `accountStatement`, `subaccountBalances`, `incomeStatement`, `balanceSheet` | Reports, see below. |
| `normalSide(account)` | `debit` for assets and expenses, `credit` for liabilities, equity and income; flipped for contra accounts. |

**Results, not exceptions.** Every call resolves to `{ ok: true, … }` or `{ ok: false, problems }`, where a problem is
`{ code, message, path? }` and `code` is one of `invalidInput`, `unknownAccount`, `inactiveAccount`, `unbalanced`,
`amountOverflow`, `sourceKeyConflict`, `entryNotFound`, `alreadyReversed`, `cannotReverseReversal`,
`accountTypeChange`. A refused entry stores nothing and lists every problem with its path in your input.

**Failures are not refusals.** If your store rejects, the call rejects with your store's error. If your store returns
data that breaks a ledger rule (an entry that no longer balances, a page larger than asked for, entries outside the
query or out of order), the call rejects with a `LedgerStoreDataError` naming the entry. A report is complete or the
call fails; it is never silently truncated.

**Input rules.** Amounts are positive safe integers (`10.5`, `0`, `-5` and `2 ** 53` are refused; the side carries the
direction). Dates are calendar days that exist, without a time. Text is stored in Unicode NFC, without control
characters, and capped (description 500, memo 200, account name 120). An entry has 2–200 lines and up to 20 references.
Line order matters for duplicate detection: build entries deterministically from your records.

## Reports

Every report has `{ report, schemaVersion: 1, generatedAt, …, sections }`, one section per currency sorted by code.
Balances are signed on the account's normal side (positive = normal); a contra row reduces its section's total.

- **Trial balance** (`asOf`): every account with entries through that day, its net balance in the debit or credit
  column, the totals and `balanced`.
- **Account statement** (`accountCode`, `fromDate`, `toDate`, optional `subaccount`): opening balance, each line with its
  running balance, closing balance.
- **Sub-account balances** (`accountCode`, `asOf`): the balance per sub-account (`null` for lines without one), e.g. what
  each artist is owed.
- **Income statement** (`fromDate`, `toDate`): income and expense rows, totals and net income.
- **Balance sheet** (`asOf`): assets, liabilities, equity, current earnings (income minus expenses through `asOf`; there
  is no period closing) and `balanced`.

Reports read the journal in pages of 500 until your store reports no next page, which is fine for a small business
(tens of thousands of entries).

**Untrusted text.** Descriptions, memos, sub-account keys and references come from your input and appear unchanged in
the JSON. Escape them when you render HTML. When you export to a spreadsheet (CSV, XLSX), guard every text cell that
starts with `=`, `+`, `-`, `@`, a tab or a carriage return (for example, prefix it with `'`), or a spreadsheet may run
it as a formula.

## Storage

The library defines two narrow interfaces; you implement them on your own data layer (Postgres, SQLite, a document
store) and pass them to `createLedger`:

```ts
interface AccountStore {
  listAccounts(): Promise<readonly Account[]>; // at most 2,000
  createAccounts(accounts: readonly Account[]): Promise<{ created: readonly string[] }>; // insert-if-absent, one transaction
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

Your store must keep these guarantees:

- **One entry per `sourceKey`**: a unique index; on a conflict, return `duplicateSourceKey` with the stored entry.
- **One reversal per entry**: a unique index on `reversesEntryId`; on a conflict, return `alreadyReversed` with the
  existing reversal.
- **Append-only**: never update or delete an entry. Deny `UPDATE` and `DELETE` on the journal table in your database
  (a trigger or a role without those grants), so nothing outside the library can change history either.
- **`appendEntry` is one atomic write.**
- **`listEntries`** orders by `date`, then `postedAt`, then `id` (plain code-unit order), filters by the date range
  (inclusive) and by account (entries with any line on it), pages with an opaque `nextCursor` (absent on the last page)
  and never returns more than `limit`.
- **Round trip**: return exactly what was stored. An absent optional field (`subaccount`, `memo`, `reversesEntryId`,
  `description` of an account) is omitted or `undefined`, never `null`.

The ledger re-validates everything your store returns, so a row edited outside the library fails loudly instead of
producing a wrong report.

### The store contract

`ledgerStoreContract(makeStores)` returns named async checks with no test-runner dependency. Run them in your own test
runner against your real adapter; `makeStores` must return fresh, empty stores for every check:

```ts
import { describe, it } from 'vitest';
import { ledgerStoreContract } from '@terrestrialorigin/ledger';

describe('ledger store on Postgres', () => {
  for (const check of ledgerStoreContract(async () => createEmptyPostgresStores())) {
    it(check.name, () => check.run());
  }
});
```

A broken guarantee rejects with a `StoreContractViolation` whose message starts with the check's name (`unique source
key`, `unique reversal`, `append-only`, `round trip`, `ordering`, `date filter`, `account filter`, `paging and limit`,
`accounts create-if-absent`, `account update`). The contract's entries use `crypto.randomUUID()` ids.

## Personal data

The library has no fields for names, contact or bank details. Refer to people only by opaque ids of your own records
(`subaccount: 'artist:<uuid>'`, `references: { saleId }`). Erasing a person in your app then leaves pseudonymous
bookkeeping records, which tax law usually requires you to keep.

## Development

| Command | What it does |
|---|---|
| `npm run build` | Compiles `src/` to `dist/` |
| `npm run typecheck` | Type-checks the source and the tests (build first: integration tests import `dist/`) |
| `npm run lint` | ESLint with type information |
| `npm run test:unit` | Unit tests (`src/**/*.test.ts`) |
| `npm run test:integration` | Tests of the built package through its public entry (`test/integration/`) |
| `npm run validate` | All of the above, in order |

## Licence

MIT — see [LICENSE](LICENSE).
