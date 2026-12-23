import type { Account, AccountChanges, AccountInput } from '../accounts/accountSchema.js';
import type { EntryInput } from '../journal/entrySchema.js';
import type { ReversalInput } from '../journal/reversal.js';
import type {
  AccountStatementReport,
  BalanceSheetReport,
  IncomeStatementReport,
  SubaccountBalancesReport,
  TrialBalanceReport,
} from '../reports/reportShapes.js';
import type { EnsureAccountsResult, PostResult, ReportResult, UpdateAccountResult } from './results.js';

export interface AsOfQuery {
  /** Last business day included, `YYYY-MM-DD`. */
  readonly asOf: string;
}

export interface PeriodQuery {
  readonly fromDate: string;
  readonly toDate: string;
}

export interface AccountStatementQuery extends PeriodQuery {
  readonly accountCode: string;
  readonly subaccount?: string | undefined;
}

export interface SubaccountBalancesQuery extends AsOfQuery {
  readonly accountCode: string;
}

/**
 * The ledger. Expected refusals resolve to `{ ok: false, problems }`; a store failure rejects with the store's own
 * error; data a store returns that breaks a ledger rule rejects with a `LedgerStoreDataError`.
 * There is no way to change or delete an entry: corrections are reversals.
 */
export interface Ledger {
  /** Creates the template's missing accounts; never overwrites one; refuses a change of type or contra flag. */
  ensureAccounts(template: readonly AccountInput[]): Promise<EnsureAccountsResult>;
  /** Changes an account's name, description or active flag; nothing else ever changes. */
  updateAccount(code: string, changes: AccountChanges): Promise<UpdateAccountResult>;
  listAccounts(): Promise<readonly Account[]>;
  /** Posts a balanced entry; idempotent on its source key. */
  post(input: EntryInput): Promise<PostResult>;
  /** Posts the exact mirror of an entry; at most once per entry; a reversal cannot be reversed. */
  reverse(entryId: string, input: ReversalInput): Promise<PostResult>;
  trialBalance(query: AsOfQuery): Promise<ReportResult<TrialBalanceReport>>;
  accountStatement(query: AccountStatementQuery): Promise<ReportResult<AccountStatementReport>>;
  subaccountBalances(query: SubaccountBalancesQuery): Promise<ReportResult<SubaccountBalancesReport>>;
  incomeStatement(query: PeriodQuery): Promise<ReportResult<IncomeStatementReport>>;
  balanceSheet(query: AsOfQuery): Promise<ReportResult<BalanceSheetReport>>;
}
