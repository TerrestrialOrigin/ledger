# ledger-journal Specification

## Purpose
TBD - created by archiving change add-double-entry-ledger. Update Purpose after archive.
## Requirements
### Requirement: Journal entry validation
A journal entry SHALL have a source key of 1–200 printable characters, a calendar date `YYYY-MM-DD` that exists, a
description of up to 500 characters without control characters (stored NFC), 2–200 lines and up to 20 references. A
line SHALL name an existing, active account, a side (`debit` or `credit`), an amount that is a positive safe integer in
minor units, an ISO 4217 currency code, and optionally a sub-account key and a memo of up to 200 characters. For every
currency in the entry, debits SHALL equal credits. A refused entry SHALL store nothing and SHALL list every problem
with its path.

#### Scenario: Balanced sale
- **WHEN** a host posts debits 1,080.38 to clearing and 29.62 to fees and credits 600.00 to due to artists, 400.00 to
  commission, 30.00 to surcharge income and 80.00 to sales tax (in USD minor units)
- **THEN** the entry is stored with an id, the posting time and its six lines

#### Scenario: Unbalanced entry
- **WHEN** a host posts an entry whose USD debits exceed its credits by 100
- **THEN** it is refused with `unbalanced`, the currency USD and the difference 100

#### Scenario: Two currencies
- **WHEN** an entry balances in USD but not in EUR
- **THEN** it is refused with `unbalanced` for EUR only

#### Scenario: Bad amounts and dates
- **WHEN** a line's amount is 10.5, 0, -5 or 2^53, or the date is "2026-02-30" or "2026-12-23T10:00"
- **THEN** the entry is refused with `invalidInput` at that path

#### Scenario: Unknown account
- **WHEN** a line names account 9999 that is not in the chart
- **THEN** the entry is refused with `unknownAccount` at that line's path

### Requirement: Idempotent posting
Posting SHALL be idempotent on the source key: posting a key that exists with the same date, description, references
and lines (in order) SHALL return the stored entry with status `duplicate` and store nothing; with any difference it
SHALL be refused with `sourceKeyConflict`.

#### Scenario: A webhook delivered twice
- **WHEN** the same Square payment is posted twice under `square:payment:P1`
- **THEN** exactly one entry exists and the second call returns it as `duplicate`

#### Scenario: Concurrent posts of one key
- **WHEN** two posts with the same key and payload run at the same time
- **THEN** exactly one entry is stored and both calls return it

#### Scenario: Same key, other amount
- **WHEN** a host posts `square:payment:P1` again with a different fee
- **THEN** it is refused with `sourceKeyConflict` and the stored entry is unchanged

### Requirement: Append-only journal and reversals
The ledger SHALL offer no way to change or delete an entry. `reverse` SHALL post the exact mirror of an entry (sides
swapped; accounts, amounts, currencies and sub-accounts the same) that records the entry it reverses, under the
caller's source key, date and description. An entry SHALL be reversed at most once, a reversal SHALL NOT be reversed,
and a reversal SHALL be accepted even when an account of the original has been deactivated since.

#### Scenario: Correcting a mistake
- **GIVEN** an entry posted to the wrong expense account
- **WHEN** the host reverses it and posts the correct entry
- **THEN** both the original and the reversal stay in the journal and the wrong account's balance returns to what it was

#### Scenario: Reversing twice
- **WHEN** a host reverses an entry that already has a reversal
- **THEN** it is refused with `alreadyReversed`

#### Scenario: Reversing a reversal
- **WHEN** a host reverses a reversal
- **THEN** it is refused with `cannotReverseReversal`

#### Scenario: Reversal after an account was retired
- **GIVEN** an entry on account 6300, which was deactivated afterwards
- **WHEN** the host reverses the entry
- **THEN** the reversal is posted

#### Scenario: Unknown entry
- **WHEN** a host reverses an id that does not exist
- **THEN** it is refused with `entryNotFound`

### Requirement: Failures are not refusals
A failure of the host's store SHALL reject the ledger call with the store's error, never a refusal, a duplicate or an
empty result.

#### Scenario: Store down
- **WHEN** the store rejects while appending
- **THEN** `post` rejects with that error

