// The public API of @terrestrialorigin/ledger. Nothing else is part of the package's contract.

export { createLedger } from './ledger/createLedger.js';
export type {
  AccountStatementQuery,
  AsOfQuery,
  Ledger,
  PeriodQuery,
  SubaccountBalancesQuery,
} from './ledger/ledgerApi.js';
export type { Clock, IdGenerator, LedgerDependencies } from './ledger/dependencies.js';
export type { EnsureAccountsResult, PostResult, ReportResult, UpdateAccountResult } from './ledger/results.js';

export { accountTypes, maxChartSize } from './accounts/accountSchema.js';
export type { Account, AccountChanges, AccountInput, AccountType } from './accounts/accountSchema.js';
export { normalSide } from './accounts/normalSide.js';

export { sides } from './common/side.js';
export type { Side } from './common/side.js';
export { problemCodes } from './common/problems.js';
export type { Problem, ProblemCode, ProblemPath, Refusal } from './common/problems.js';
export { LedgerSeamError, LedgerStoreDataError } from './common/errors.js';

export { maxLinesPerEntry, maxReferencesPerEntry } from './journal/entrySchema.js';
export type { EntryInput, JournalEntry, JournalLine } from './journal/entrySchema.js';
export type { ReversalInput } from './journal/reversal.js';

export { reportSchemaVersion } from './reports/reportShapes.js';
export type {
  AccountIdentity,
  AccountStatementReport,
  AccountStatementSection,
  BalanceRow,
  BalanceSheetReport,
  BalanceSheetSection,
  IncomeStatementReport,
  IncomeStatementSection,
  StatementLine,
  SubaccountBalanceRow,
  SubaccountBalancesReport,
  SubaccountBalancesSection,
  TrialBalanceReport,
  TrialBalanceRow,
  TrialBalanceSection,
} from './reports/reportShapes.js';

export { maxEntryPageLimit } from './storage/ports.js';
export type {
  AccountStore,
  AppendOutcome,
  EntryPage,
  EntryQuery,
  JournalStore,
  LedgerStores,
} from './storage/ports.js';
export { createMemoryLedgerStore } from './storage/memoryStore.js';
export type { MemoryLedgerStore } from './storage/memoryStore.js';
export { ledgerStoreContract } from './storage/storeContract.js';
export { StoreContractViolation } from './storage/contract/contractSupport.js';
export type { LedgerStoresFactory, StoreContractCheck } from './storage/contract/contractSupport.js';
