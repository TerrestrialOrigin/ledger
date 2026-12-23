# Test plan: add-double-entry-ledger

Layers: U = unit (`src/**/*.test.ts`, Vitest, memory store and fixed clock/ids), I = integration
(`test/integration/**/*.test.ts`, imports the BUILT package by name through its public entry, no mocks). No E2E (no
user interface). Test titles are binding: a renamed test updates its row.

## ledger-accounts

| Scenario | Layer | Test |
|---|---|---|
| Normal sides | U | `accounts/normalSide.test.ts` "debit for assets and expenses, credit for the rest, flipped for contra" |
| Invalid account | U | `accounts/accountSchema.test.ts` "refuses a __proto__ code, an empty name and an unknown type with their paths" |
| First run and re-run | U, I | `ledger/ledger.accounts.test.ts` "ensuring a template twice creates once and then reports unchanged"; `test/integration/galleryScenario.test.ts` "sets up the gallery chart once" |
| A renamed account is kept | U | `ledger/ledger.accounts.test.ts` "a renamed account keeps its name and is reported as differing" |
| Type change refused | U | `ledger/ledger.accounts.test.ts` "a template that changes a type or contra flag is refused whole" |
| Retired account | U | `ledger/ledger.posting.test.ts` "an inactive account takes no new postings but still counts in reports" |

## ledger-journal

| Scenario | Layer | Test |
|---|---|---|
| Balanced sale | U, I | `ledger/ledger.posting.test.ts` "posts a balanced entry with id, posting time and lines"; `test/integration/galleryScenario.test.ts` "a consigned card sale splits into fee, artist share, commission, surcharge and tax" |
| Unbalanced entry | U | `journal/balance.test.ts` "reports the currency and the difference of an unbalanced entry" |
| Two currencies | U | `journal/balance.test.ts` "checks each currency on its own" |
| Bad amounts and dates | U | `journal/entrySchema.test.ts` "refuses 10.5, 0, -5 and unsafe amounts"; `common/calendarDay.test.ts` "refuses impossible days and times" |
| Unknown account | U | `ledger/ledger.posting.test.ts` "an unknown account is refused at the line's path" |
| A webhook delivered twice | U, I | `ledger/ledger.posting.test.ts` "the same key and payload returns the original as duplicate"; `test/integration/galleryScenario.test.ts` "a repeated Square payment posts once" |
| Concurrent posts of one key | U | `ledger/ledger.posting.test.ts` "two concurrent posts of one key store one entry and both return it" |
| Same key, other amount | U | `ledger/ledger.posting.test.ts` "the same key with another payload is a sourceKeyConflict"; `journal/samePosting.test.ts` "differs on any field or line order" |
| Correcting a mistake | U | `ledger/ledger.reversal.test.ts` "a reversal mirrors every line and restores the balances" |
| Reversing twice | U | `ledger/ledger.reversal.test.ts` "an entry is reversed at most once" |
| Reversing a reversal | U | `ledger/ledger.reversal.test.ts` "a reversal cannot be reversed" |
| Reversal after an account was retired | U | `ledger/ledger.reversal.test.ts` "a reversal is accepted on an account retired since" |
| Unknown entry | U | `ledger/ledger.reversal.test.ts` "reversing an unknown id is entryNotFound" |
| Store down | U | `ledger/ledger.posting.test.ts` "a store failure rejects the call with the store's error" |

## ledger-reports

| Scenario | Layer | Test |
|---|---|---|
| Empty ledger | U | `reports/trialBalance.test.ts` "an empty ledger gives a trial balance with no sections" |
| Many pages | U | `ledger/ledger.reports.test.ts` "a report reads every page of 1,203 entries in pages of at most 500" |
| After a sale, payout and artist payment | U, I | `reports/trialBalance.test.ts` "nets each account into the debit or credit column and balances"; `test/integration/galleryScenario.test.ts` "the trial balance after sale, payout and artist payment matches the worked example" |
| What each artist is owed | U, I | `reports/subaccountBalances.test.ts` "groups an account's balance by sub-account, null for lines without one"; `test/integration/galleryScenario.test.ts` "due to artists shows what each artist is owed" |
| Statement with opening balance | U | `reports/accountStatement.test.ts` "opening balance before the range, running balance per line, closing balance" |
| Gallery-owned sale | U, I | `reports/incomeStatement.test.ts` "income, expenses and net income for the period"; `test/integration/galleryScenario.test.ts` "a gallery-owned sale books cost of goods and nets 280.42" |
| Contra asset | U | `reports/balanceSheet.test.ts` "a contra asset reduces total assets and the sheet balances with current earnings" |

## ledger-storage

| Scenario | Layer | Test |
|---|---|---|
| Tampered row | U | `ledger/ledger.reports.test.ts` "a stored entry that no longer balances fails the report naming the entry" |
| Memory store guarantees | U, I | `storage/memoryStore.test.ts` "passes every store contract check"; `test/integration/storeContract.test.ts` "the published memory store passes the published contract" |
| A broken store fails the contract | U, I | `storage/storeContract.test.ts` "a store that accepts a duplicate source key fails the unique source key check"; `test/integration/storeContract.test.ts` "the contract fails a store that breaks each guarantee" |

## Additional tests (beyond the scenario rows above)

| Covers | Layer | Test |
|---|---|---|
| Bad amounts and dates; L3 hostile input; L6 opaque keys | U | `common/calendarDay.test.ts` "accepts existing days, leap days included"; `journal/entrySchema.test.ts` "refuses impossible dates and dates with times at the date path", "refuses a __proto__ reference key, control characters, too many lines and extra fields", "refuses a sub-account or reference value that is not an opaque key or short text", "stores text in NFC and fills the defaults" |
| Sums stay safe integers (D2) | U | `journal/balance.test.ts` "reports amountOverflow when a currency adds up beyond the safe integer range" |
| Updating and retiring accounts | U | `ledger/ledger.accounts.test.ts` "updating an account changes only its name, description and active flag" |
| A refused entry lists every problem | U | `ledger/ledger.posting.test.ts` "lists every problem of a refused entry and stores nothing" |
| Idempotent reversal | U | `ledger/ledger.reversal.test.ts` "a retried reversal under the same source key returns it as duplicate" |
| Report queries are validated | U | `ledger/ledger.reports.test.ts` "refuses report queries with impossible dates, reversed periods or unknown accounts" |
| Statement per sub-account; contra income | U | `reports/accountStatement.test.ts` "with a sub-account, shows only that sub-account's lines"; `reports/incomeStatement.test.ts` "a contra income account reduces total income" |
| Memory store bounds | U | `storage/memoryStore.test.ts` "rejects a limit outside 1 to 1,000 and a cursor it did not issue" |
| The contract fails each broken store | U | `storage/storeContract.test.ts` "a store that accepts a second reversal fails the unique reversal check", "a store that returns entries out of order fails the ordering check", "a store that returns more than the limit fails the paging and limit check", "names the check and keeps the cause when the store itself throws" |
| Worked example E1a/E1b, E4a, E4b, E6 and the balance sheet | I | `test/integration/galleryScenario.test.ts` "the fee arriving later (E1a, E1b) leaves the same balances as one entry", "a full refund keeps the fee as the gallery's only cost", "a partial refund returns a tenth of the price, tax and surcharge", "the tax remittance clears sales tax payable", "the balance sheet balances through the whole scenario" |

## Mutation check (GATE 2b, by inspection)

| Implementation line | Test that turns red when it is deleted |
|---|---|
| Per-currency balance check | "reports the currency and the difference of an unbalanced entry", "checks each currency on its own" |
| Positive safe-integer amount rule | "refuses 10.5, 0, -5 and unsafe amounts" |
| Duplicate payload comparison | "the same key with another payload is a sourceKeyConflict" |
| Duplicate returns the original | "the same key and payload returns the original as duplicate" |
| Unique reversal / no reversal of a reversal | "an entry is reversed at most once", "a reversal cannot be reversed" |
| Inactive account refusal and the reversal exception | "an inactive account takes no new postings…", "a reversal is accepted on an account retired since" |
| Template never overwrites; type change refusal | "a renamed account keeps its name…", "a template that changes a type…" |
| Paging until no next cursor | "a report reads every page of 1,203 entries…" |
| Re-validation of stored entries | "a stored entry that no longer balances fails the report naming the entry" |
| Contra sign in sections | "a contra asset reduces total assets…" |
| Store contract unique-key check | "a store that accepts a duplicate source key fails…" |
