# ledger-reports Specification

## Purpose
TBD - created by archiving change add-double-entry-ledger. Update Purpose after archive.
## Requirements
### Requirement: Report shape
Every report SHALL be plain JSON with its report name, `schemaVersion: 1`, the generation time from the clock seam and
one section per currency, with amounts as integers in minor units and balances signed on the account's normal side. A
report SHALL include every entry in its range or fail; it SHALL never be silently truncated. A report over a ledger
without entries SHALL be a valid report with no rows.

#### Scenario: Empty ledger
- **WHEN** a host asks for a trial balance of a ledger without entries
- **THEN** it receives a trial balance with no sections and no error

#### Scenario: Many pages
- **GIVEN** 1,203 entries
- **WHEN** a host asks for a trial balance
- **THEN** every entry counts, read in pages of at most 500

### Requirement: Trial balance
`trialBalance({ asOf })` SHALL list, per currency, every account with entries on or before `asOf`, with its net balance
in the debit or the credit column, the column totals and whether they are equal.

#### Scenario: After a sale, payout and artist payment
- **GIVEN** the consigned sale of the worked example, its payout and the artist's payment
- **WHEN** the host asks for the trial balance
- **THEN** it shows bank 480.38 and fees 29.62 debit, commission 400.00, surcharge income 30.00 and sales tax 80.00
  credit, totals 510.00 each, balanced

### Requirement: Account statement and sub-account balances
`accountStatement({ accountCode, fromDate, toDate, subaccount? })` SHALL give the opening balance before `fromDate`,
each line in the range in journal order with its running balance, and the closing balance; with a sub-account, only
that sub-account's lines. `subaccountBalances({ accountCode, asOf })` SHALL give the balance per sub-account, lines
without one grouped under `null`.

#### Scenario: What each artist is owed
- **GIVEN** sales crediting due to artists 600.00 for `artist:A` and 250.00 for `artist:B`, and a payment of 600.00 to
  `artist:A`
- **WHEN** the host asks for the sub-account balances of due to artists
- **THEN** `artist:A` is 0 and `artist:B` is 250.00

#### Scenario: Statement with opening balance
- **WHEN** the host asks for the clearing account's statement for December
- **THEN** the opening balance is the November closing balance and each December line shows its running balance

### Requirement: Income statement and balance sheet
`incomeStatement({ fromDate, toDate })` SHALL list income and expense accounts with their balances for the period, the
totals and net income. `balanceSheet({ asOf })` SHALL list assets, liabilities and equity, current earnings (income
minus expense through `asOf`), the totals and whether assets equal liabilities plus equity plus current earnings. A
contra account SHALL reduce its section's total.

#### Scenario: Gallery-owned sale
- **GIVEN** a gallery-owned piece sold for 500.00 with cost of goods 220.00 and a fee of 14.58, plus 15.00 surcharge
- **WHEN** the host asks for the income statement of that day
- **THEN** income is 515.00, expenses 234.58 and net income 280.42

#### Scenario: Contra asset
- **GIVEN** equipment 5,000.00 and accumulated depreciation 1,000.00
- **WHEN** the host asks for the balance sheet
- **THEN** total assets include 4,000.00 for them and the sheet balances

