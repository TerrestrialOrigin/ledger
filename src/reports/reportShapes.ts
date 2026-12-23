import type { AccountType } from '../accounts/accountSchema.js';
import type { Side } from '../common/side.js';

/*
 * Every report is plain JSON: amounts are integers in minor units next to their ISO 4217 code, one section per
 * currency (sorted by code), balances signed on the account's normal side (positive = normal). Text fields come from
 * the host's input: escape them when rendering HTML and guard spreadsheet cells against formula injection.
 */

export const reportSchemaVersion = 1;

export interface ReportEnvelope<Name extends string> {
  readonly report: Name;
  readonly schemaVersion: typeof reportSchemaVersion;
  /** ISO 8601 instant from the clock seam. */
  readonly generatedAt: string;
}

export interface AccountIdentity {
  readonly accountCode: string;
  readonly accountName: string;
  readonly accountType: AccountType;
  readonly contra: boolean;
}

export interface TrialBalanceRow extends AccountIdentity {
  /** The account's net balance when it is a debit, else 0. */
  readonly debitMinor: number;
  /** The account's net balance when it is a credit, else 0. */
  readonly creditMinor: number;
}

export interface TrialBalanceSection {
  readonly currency: string;
  readonly rows: readonly TrialBalanceRow[];
  readonly totalDebitMinor: number;
  readonly totalCreditMinor: number;
  readonly balanced: boolean;
}

export interface TrialBalanceReport extends ReportEnvelope<'trialBalance'> {
  readonly asOf: string;
  readonly sections: readonly TrialBalanceSection[];
}

export interface StatementLine {
  readonly entryId: string;
  readonly date: string;
  readonly description: string;
  readonly sourceKey: string;
  readonly side: Side;
  readonly amountMinor: number;
  readonly subaccount: string | null;
  readonly memo: string | null;
  readonly references: Readonly<Record<string, string>>;
  readonly reversesEntryId: string | null;
  readonly runningBalanceMinor: number;
}

export interface AccountStatementSection {
  readonly currency: string;
  /** Balance of everything before `fromDate`. */
  readonly openingBalanceMinor: number;
  readonly lines: readonly StatementLine[];
  readonly closingBalanceMinor: number;
}

export interface AccountStatementReport extends ReportEnvelope<'accountStatement'>, AccountIdentity {
  readonly normalSide: Side;
  readonly subaccount: string | null;
  readonly fromDate: string;
  readonly toDate: string;
  readonly sections: readonly AccountStatementSection[];
}

export interface SubaccountBalanceRow {
  /** `null` groups the lines without a sub-account. */
  readonly subaccount: string | null;
  readonly balanceMinor: number;
}

export interface SubaccountBalancesSection {
  readonly currency: string;
  readonly rows: readonly SubaccountBalanceRow[];
  readonly totalMinor: number;
}

export interface SubaccountBalancesReport extends ReportEnvelope<'subaccountBalances'>, AccountIdentity {
  readonly normalSide: Side;
  readonly asOf: string;
  readonly sections: readonly SubaccountBalancesSection[];
}

export interface BalanceRow extends AccountIdentity {
  /** Signed on the account's own normal side; a contra row reduces its section's total. */
  readonly balanceMinor: number;
}

export interface IncomeStatementSection {
  readonly currency: string;
  readonly income: readonly BalanceRow[];
  readonly expenses: readonly BalanceRow[];
  readonly totalIncomeMinor: number;
  readonly totalExpensesMinor: number;
  readonly netIncomeMinor: number;
}

export interface IncomeStatementReport extends ReportEnvelope<'incomeStatement'> {
  readonly fromDate: string;
  readonly toDate: string;
  readonly sections: readonly IncomeStatementSection[];
}

export interface BalanceSheetSection {
  readonly currency: string;
  readonly assets: readonly BalanceRow[];
  readonly liabilities: readonly BalanceRow[];
  readonly equity: readonly BalanceRow[];
  readonly totalAssetsMinor: number;
  readonly totalLiabilitiesMinor: number;
  readonly totalEquityMinor: number;
  /** Income minus expenses through `asOf` (there is no period closing). */
  readonly currentEarningsMinor: number;
  /** Assets equal liabilities plus equity plus current earnings. */
  readonly balanced: boolean;
}

export interface BalanceSheetReport extends ReportEnvelope<'balanceSheet'> {
  readonly asOf: string;
  readonly sections: readonly BalanceSheetSection[];
}
