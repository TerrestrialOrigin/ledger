## 1. Foundations

- [x] 1.1 `common/`: problem type and codes (D5), text rules (NFC, control characters, lengths), calendar days (D4), amounts and safe sums (D2)
- [x] 1.2 `accounts/`: Account type and zod schema, normal side, template comparison (created / unchanged / differs / type change) (D3)
- [x] 1.3 `journal/`: entry input and stored entry schemas, per-currency balance check, same-posting comparison, reversal builder (D4, D6, D7)

## 2. Storage

- [x] 2.1 `storage/ports.ts`: AccountStore, JournalStore, AppendOutcome, EntryQuery, EntryPage (D8)
- [x] 2.2 `storage/memoryStore.ts`: both interfaces with every guarantee (D8)
- [x] 2.3 `storage/storeContract.ts`: named checks without a test-runner dependency (D9)

## 3. Ledger service and reports

- [x] 3.1 `ledger/`: `createLedger` with clock and id seams; `ensureAccounts`, `updateAccount`, `post`, `reverse`; re-validation of store data (D3, D5–D8, D11)
- [x] 3.2 `reports/`: trial balance, account statement, sub-account balances, income statement, balance sheet, shared accumulation on `Map`, report shapes (D10)
- [x] 3.3 Ledger report methods paging through the journal (500 per page) (D10)
- [x] 3.4 `index.ts`: the public API only

## 4. Documentation

- [x] 4.1 README: install, example (chart, sale, refund, reports), host store guarantees (unique keys, no UPDATE/DELETE), escaping and spreadsheet-injection note, the store contract
- [x] 4.2 `ThreatModel.md` (design § Security analysis)

## 5. Testing & Verification

- [x] 5.1 Write every test in test-plan.md (unit and integration); static checks only (build, typecheck, lint); run NO suites
- [x] 5.2 `/opsx:verify`; fix every finding
- [x] 5.3 Mutation check by inspection against test-plan.md
- [x] 5.4 `npm run validate` ONCE (build → typecheck → lint → unit → integration): unit 49 passed, integration 13 passed, 0 failed, 0 skipped (2026-12-23)
- [x] 5.5 `npm publish --dry-run` and record the tarball integrity (0.1.0, 179 files, `sha512-rWLb7oEBMG9QvoyvyZttiArT8Q2rYpdsWk0qzNdqGR6KayiyBTkna1HnTBlkJ5mz50MSETxQGqSifyMNrc31ww==`); the owner publishes `0.1.0`
- [x] 5.6 `/opsx:archive`
