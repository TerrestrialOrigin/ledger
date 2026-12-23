import type { Account } from '../accounts/accountSchema.js';
import type { JournalEntry } from '../journal/entrySchema.js';
import { compareText } from '../storage/journalOrder.js';
import {
  accountIdentity,
  entriesThrough,
  indexChart,
  requireAccount,
  sortedCurrencies,
  sumMinor,
  totalsByCurrency,
} from './accumulate.js';
import type { ChartIndex, SideTotals, TotalsByAccount } from './accumulate.js';
import { reportSchemaVersion } from './reportShapes.js';
import type { TrialBalanceReport, TrialBalanceRow, TrialBalanceSection } from './reportShapes.js';

export interface TrialBalanceInput {
  readonly accounts: readonly Account[];
  /** In journal order; entries after `asOf` are ignored. */
  readonly entries: readonly JournalEntry[];
  readonly asOf: string;
  readonly generatedAt: string;
}

/** Per currency: every account with entries through `asOf`, its net balance in one column, the totals. */
export function buildTrialBalance(input: TrialBalanceInput): TrialBalanceReport {
  const chart = indexChart(input.accounts);
  const totals = totalsByCurrency(entriesThrough(input.entries, input.asOf));
  return {
    report: 'trialBalance',
    schemaVersion: reportSchemaVersion,
    generatedAt: input.generatedAt,
    asOf: input.asOf,
    sections: sortedCurrencies(totals).map(([currency, accountTotals]) => trialBalanceSection(currency, accountTotals, chart)),
  };
}

function trialBalanceSection(currency: string, totals: TotalsByAccount, chart: ChartIndex): TrialBalanceSection {
  const rows = [...totals]
    .sort(([left], [right]) => compareText(left, right))
    .map(([accountCode, accountTotals]) => trialBalanceRow(requireAccount(chart, accountCode), accountTotals));
  const totalDebitMinor = sumMinor(rows.map((row) => row.debitMinor), 'the debit column');
  const totalCreditMinor = sumMinor(rows.map((row) => row.creditMinor), 'the credit column');
  return { currency, rows, totalDebitMinor, totalCreditMinor, balanced: totalDebitMinor === totalCreditMinor };
}

function trialBalanceRow(account: Account, totals: SideTotals): TrialBalanceRow {
  const netDebitMinor = totals.debitMinor - totals.creditMinor;
  return {
    ...accountIdentity(account),
    debitMinor: Math.max(netDebitMinor, 0),
    creditMinor: Math.max(0 - netDebitMinor, 0),
  };
}
