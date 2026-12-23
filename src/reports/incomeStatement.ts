import type { Account } from '../accounts/accountSchema.js';
import type { JournalEntry } from '../journal/entrySchema.js';
import {
  balanceRows,
  differenceMinor,
  entriesBetween,
  indexChart,
  sectionTotal,
  sortedCurrencies,
  totalsByCurrency,
} from './accumulate.js';
import type { ChartIndex, TotalsByAccount } from './accumulate.js';
import { reportSchemaVersion } from './reportShapes.js';
import type { IncomeStatementReport, IncomeStatementSection } from './reportShapes.js';

export interface IncomeStatementInput {
  readonly accounts: readonly Account[];
  /** Entries outside the period are ignored. */
  readonly entries: readonly JournalEntry[];
  readonly fromDate: string;
  readonly toDate: string;
  readonly generatedAt: string;
}

/** Per currency: income and expense accounts with their balances for the period, the totals and net income. */
export function buildIncomeStatement(input: IncomeStatementInput): IncomeStatementReport {
  const chart = indexChart(input.accounts);
  const totals = totalsByCurrency(entriesBetween(input.entries, input.fromDate, input.toDate));
  return {
    report: 'incomeStatement',
    schemaVersion: reportSchemaVersion,
    generatedAt: input.generatedAt,
    fromDate: input.fromDate,
    toDate: input.toDate,
    sections: sortedCurrencies(totals)
      .map(([currency, accountTotals]) => incomeStatementSection(currency, accountTotals, chart))
      .filter((section) => section.income.length > 0 || section.expenses.length > 0),
  };
}

function incomeStatementSection(currency: string, totals: TotalsByAccount, chart: ChartIndex): IncomeStatementSection {
  const income = balanceRows(totals, chart, 'income');
  const expenses = balanceRows(totals, chart, 'expense');
  const totalIncomeMinor = sectionTotal(income);
  const totalExpensesMinor = sectionTotal(expenses);
  return {
    currency,
    income,
    expenses,
    totalIncomeMinor,
    totalExpensesMinor,
    netIncomeMinor: differenceMinor(totalIncomeMinor, totalExpensesMinor, 'net income'),
  };
}
