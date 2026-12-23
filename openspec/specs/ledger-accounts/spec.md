# ledger-accounts Specification

## Purpose
TBD - created by archiving change add-double-entry-ledger. Update Purpose after archive.
## Requirements
### Requirement: Account definition
An account SHALL have a code matching `^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$`, a name of 1–120 characters without control
characters (stored NFC), a type (`asset`, `liability`, `equity`, `income` or `expense`), a contra flag, an active flag
and an optional description of up to 500 characters. Its normal side SHALL be debit for assets and expenses and credit
for liabilities, equity and income, flipped for a contra account. A chart SHALL hold at most 2,000 accounts.

#### Scenario: Normal sides
- **WHEN** the ledger reports the normal side of an asset, an income account and a contra asset
- **THEN** they are debit, credit and credit

#### Scenario: Invalid account
- **WHEN** a host defines an account with the code `__proto__`, an empty name or the type `revenue`
- **THEN** the definition is refused with `invalidInput` and the path of the field, and nothing is stored

### Requirement: Creating accounts from a template
`ensureAccounts(template)` SHALL create every account whose code does not exist, SHALL never overwrite an existing
account, and SHALL report which codes it created, which were unchanged and which differ in name or description. A
template whose type or contra flag differs from an existing account with the same code SHALL be refused as a whole with
`accountTypeChange`, creating nothing.

#### Scenario: First run and re-run
- **GIVEN** an empty chart
- **WHEN** a host ensures a template of 40 accounts twice
- **THEN** the first call creates 40 and the second creates none and reports 40 unchanged

#### Scenario: A renamed account is kept
- **GIVEN** the host renamed account 4000 to "Commissions"
- **WHEN** it ensures the template again
- **THEN** the name stays "Commissions" and 4000 is reported as differing

#### Scenario: Type change refused
- **GIVEN** account 4300 is income
- **WHEN** a template defines 4300 as a contra expense
- **THEN** the call is refused with `accountTypeChange` and no account of the template is created

### Requirement: Updating and retiring accounts
`updateAccount` SHALL change only an account's name, description and active flag; an account SHALL never be deleted.
An inactive account SHALL take no new postings and SHALL still appear in reports.

#### Scenario: Retired account
- **GIVEN** account 6300 was deactivated
- **WHEN** a host posts an entry with a line on 6300
- **THEN** the entry is refused with `inactiveAccount`, and earlier entries on 6300 still count in every report

