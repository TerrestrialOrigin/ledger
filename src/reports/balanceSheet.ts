import type { Account } from '../accounts/accountSchema.js';
import type { JournalEntry } from '../journal/entrySchema.js';
import {
  balanceRows,
  differenceMinor,
  entriesThrough,
  indexChart,
  sectionTotal,
  sortedCurrencies,
  sumMinor,
  totalsByCurrency,
} from './accumulate.js';
import type { ChartIndex, TotalsByAccount } from './accumulate.js';
import { reportSchemaVersion } from './reportShapes.js';
import type { BalanceSheetReport, BalanceSheetSection } from './reportShapes.js';

export interface BalanceSheetInput {
  readonly accounts: readonly Account[];
  /** Entries after `asOf` are ignored. */
  readonly entries: readonly JournalEntry[];
  readonly asOf: string;
  readonly generatedAt: string;
}

/** Per currency: assets, liabilities, equity and current earnings through `asOf`, and whether the sheet balances. */
export function buildBalanceSheet(input: BalanceSheetInput): BalanceSheetReport {
  const chart = indexChart(input.accounts);
  const totals = totalsByCurrency(entriesThrough(input.entries, input.asOf));
  return {
    report: 'balanceSheet',
    schemaVersion: reportSchemaVersion,
    generatedAt: input.generatedAt,
    asOf: input.asOf,
    sections: sortedCurrencies(totals).map(([currency, accountTotals]) => balanceSheetSection(currency, accountTotals, chart)),
  };
}

function balanceSheetSection(currency: string, totals: TotalsByAccount, chart: ChartIndex): BalanceSheetSection {
  const assets = balanceRows(totals, chart, 'asset');
  const liabilities = balanceRows(totals, chart, 'liability');
  const equity = balanceRows(totals, chart, 'equity');
  const totalAssetsMinor = sectionTotal(assets);
  const totalLiabilitiesMinor = sectionTotal(liabilities);
  const totalEquityMinor = sectionTotal(equity);
  const currentEarningsMinor = currentEarnings(totals, chart);
  const claimsMinor = sumMinor(
    [totalLiabilitiesMinor, totalEquityMinor, currentEarningsMinor],
    'liabilities, equity and current earnings',
  );
  return {
    currency,
    assets,
    liabilities,
    equity,
    totalAssetsMinor,
    totalLiabilitiesMinor,
    totalEquityMinor,
    currentEarningsMinor,
    balanced: totalAssetsMinor === claimsMinor,
  };
}

/** Income minus expenses through `asOf`: there is no period closing, so all of it is current. */
function currentEarnings(totals: TotalsByAccount, chart: ChartIndex): number {
  const income = sectionTotal(balanceRows(totals, chart, 'income'));
  const expenses = sectionTotal(balanceRows(totals, chart, 'expense'));
  return differenceMinor(income, expenses, 'current earnings');
}
