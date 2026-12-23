import type { Account, AccountType } from '../accounts/accountSchema.js';
import { normalSide } from '../accounts/normalSide.js';
import { LedgerStoreDataError } from '../common/errors.js';
import { addMinorOrThrow } from '../common/money.js';
import type { Side } from '../common/side.js';
import type { JournalEntry, JournalLine } from '../journal/entrySchema.js';
import { compareText } from '../storage/journalOrder.js';
import type { AccountIdentity, BalanceRow } from './reportShapes.js';

export interface SideTotals {
  readonly debitMinor: number;
  readonly creditMinor: number;
}

/** Debit and credit totals per account code, accumulated on a `Map` (never an object keyed by host strings). */
export type TotalsByAccount = ReadonlyMap<string, SideTotals>;

/** Totals per currency, then per account. */
export type TotalsByCurrency = ReadonlyMap<string, TotalsByAccount>;

export type ChartIndex = ReadonlyMap<string, Account>;

export function indexChart(accounts: readonly Account[]): ChartIndex {
  return new Map(accounts.map((account) => [account.code, account]));
}

/** The account a stored line names; a line on an account missing from the chart fails the report. */
export function requireAccount(chart: ChartIndex, accountCode: string): Account {
  const account = chart.get(accountCode);
  if (account === undefined) {
    throw new LedgerStoreDataError(`The journal uses account ${JSON.stringify(accountCode)}, which is not in the chart`);
  }
  return account;
}

export function addToTotals(totals: SideTotals, line: Pick<JournalLine, 'side' | 'amountMinor'>): SideTotals {
  return line.side === 'debit'
    ? { ...totals, debitMinor: addMinorOrThrow(totals.debitMinor, line.amountMinor, 'a debit total') }
    : { ...totals, creditMinor: addMinorOrThrow(totals.creditMinor, line.amountMinor, 'a credit total') };
}

/** Sums every line of the entries per currency and account. */
export function totalsByCurrency(entries: readonly JournalEntry[]): TotalsByCurrency {
  const totals = new Map<string, Map<string, SideTotals>>();
  for (const line of entries.flatMap((entry) => entry.lines)) {
    const accounts = totals.get(line.currency) ?? new Map<string, SideTotals>();
    accounts.set(line.accountCode, addToTotals(accounts.get(line.accountCode) ?? { debitMinor: 0, creditMinor: 0 }, line));
    totals.set(line.currency, accounts);
  }
  return totals;
}

/** A balance signed on `side`: positive when the account's balance lies on that side. */
export function signedBalance(totals: SideTotals, side: Side): number {
  return side === 'debit' ? totals.debitMinor - totals.creditMinor : totals.creditMinor - totals.debitMinor;
}

export function sumMinor(amounts: readonly number[], context: string): number {
  return amounts.reduce((sum, amount) => addMinorOrThrow(sum, amount, context), 0);
}

export function accountIdentity(account: Account): AccountIdentity {
  return { accountCode: account.code, accountName: account.name, accountType: account.type, contra: account.contra };
}

/** Rows for every account of `type` with activity, sorted by code, each signed on its own normal side. */
export function balanceRows(totals: TotalsByAccount, chart: ChartIndex, type: AccountType): readonly BalanceRow[] {
  return [...totals]
    .map(([accountCode, accountTotals]) => ({ account: requireAccount(chart, accountCode), accountTotals }))
    .filter(({ account }) => account.type === type)
    .sort((left, right) => compareText(left.account.code, right.account.code))
    .map(({ account, accountTotals }) => ({
      ...accountIdentity(account),
      balanceMinor: signedBalance(accountTotals, normalSide(account)),
    }));
}

/** A section's total on its type's side: contra rows count against it. */
export function sectionTotal(rows: readonly BalanceRow[]): number {
  return sumMinor(
    rows.map((row) => (row.contra ? 0 - row.balanceMinor : row.balanceMinor)),
    'a section total',
  );
}

export function sortedCurrencies<Value>(byCurrency: ReadonlyMap<string, Value>): readonly [string, Value][] {
  return [...byCurrency].sort(([left], [right]) => compareText(left, right));
}

/** `left - right`, refusing a result outside the safe integer range. */
export function differenceMinor(left: number, right: number, context: string): number {
  return addMinorOrThrow(left, 0 - right, context);
}

/** The line's amount signed on `side`: positive when the line lies on that side. */
export function signedLineAmount(line: Pick<JournalLine, 'side' | 'amountMinor'>, side: Side): number {
  return line.side === side ? line.amountMinor : 0 - line.amountMinor;
}

export function entriesThrough(entries: readonly JournalEntry[], lastDay: string): readonly JournalEntry[] {
  return entries.filter((entry) => entry.date <= lastDay);
}

export function entriesBetween(entries: readonly JournalEntry[], firstDay: string, lastDay: string): readonly JournalEntry[] {
  return entries.filter((entry) => entry.date >= firstDay && entry.date <= lastDay);
}
