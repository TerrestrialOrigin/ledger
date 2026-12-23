# ledger-storage Specification

## Purpose
TBD - created by archiving change add-double-entry-ledger. Update Purpose after archive.
## Requirements
### Requirement: Storage interfaces
The library SHALL define an account store (list, create-if-absent in one transaction, update) and a journal store
(append, find by id, find by source key, list a bounded page). A journal store SHALL keep one entry per source key and
one reversal per entry, SHALL never update or delete an entry, and SHALL list entries ordered by date, posting time and
id, filtered by date range and account, with an opaque cursor and at most the requested limit (1–1000). The ledger
SHALL re-validate every account and entry a store returns and SHALL fail loudly on an invalid one.

#### Scenario: Tampered row
- **GIVEN** a host's stored entry whose lines were edited outside the library so that it no longer balances
- **WHEN** the ledger reads it for a report
- **THEN** the report call fails naming the entry, and no report is produced

### Requirement: In-memory store
The package SHALL ship an in-memory store that implements both interfaces with every guarantee, for tests and small
hosts.

#### Scenario: Memory store guarantees
- **WHEN** the store contract runs against the in-memory store
- **THEN** every check passes

### Requirement: Store contract
The package SHALL export a store contract: a list of named asynchronous checks, with no test-runner dependency, that a
host runs against its own store adapter to prove the guarantees (unique source key, unique reversal, ordering, date and
account filters, paging and limits, create-if-absent).

#### Scenario: A broken store fails the contract
- **GIVEN** a store that accepts two entries with the same source key
- **WHEN** the contract runs against it
- **THEN** the unique source key check fails with a message naming the guarantee

