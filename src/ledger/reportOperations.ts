import { parseWith } from '../common/parse.js';
import { buildAccountStatement } from '../reports/accountStatement.js';
import { buildBalanceSheet } from '../reports/balanceSheet.js';
import { buildIncomeStatement } from '../reports/incomeStatement.js';
import type {
  AccountStatementReport,
  BalanceSheetReport,
  IncomeStatementReport,
  SubaccountBalancesReport,
  TrialBalanceReport,
} from '../reports/reportShapes.js';
import { buildSubaccountBalances } from '../reports/subaccountBalances.js';
import { buildTrialBalance } from '../reports/trialBalance.js';
import { readClock } from './dependencies.js';
import type { Ledger } from './ledgerApi.js';
import { findAccountOrRefuse } from './ledgerContext.js';
import type { LedgerContext } from './ledgerContext.js';
import {
  accountStatementQuerySchema,
  asOfQuerySchema,
  periodQuerySchema,
  subaccountBalancesQuerySchema,
} from './reportQueries.js';
import type { ReportResult } from './results.js';

type ReportOperations = Pick<
  Ledger,
  'trialBalance' | 'accountStatement' | 'subaccountBalances' | 'incomeStatement' | 'balanceSheet'
>;

/** Reports read every matching entry, page by page, so a report is complete or the call fails (design D10). */
export function reportOperations(context: LedgerContext): ReportOperations {
  return {
    trialBalance: (query) => trialBalance(context, query),
    accountStatement: (query) => accountStatement(context, query),
    subaccountBalances: (query) => subaccountBalances(context, query),
    incomeStatement: (query) => incomeStatement(context, query),
    balanceSheet: (query) => balanceSheet(context, query),
  };
}

async function trialBalance(context: LedgerContext, query: unknown): Promise<ReportResult<TrialBalanceReport>> {
  const parsed = parseWith(asOfQuerySchema, query);
  if (!parsed.ok) return parsed;
  const { asOf } = parsed.value;
  const [accounts, entries] = await Promise.all([
    context.stores.readAccounts(),
    context.stores.readAllEntries({ toDate: asOf }),
  ]);
  return { ok: true, report: buildTrialBalance({ accounts, entries, asOf, generatedAt: readClock(context.clock) }) };
}

async function accountStatement(context: LedgerContext, query: unknown): Promise<ReportResult<AccountStatementReport>> {
  const parsed = parseWith(accountStatementQuerySchema, query);
  if (!parsed.ok) return parsed;
  const { accountCode, fromDate, toDate, subaccount } = parsed.value;
  const account = await findAccountOrRefuse(context, accountCode, ['accountCode']);
  if (!account.ok) return account;
  const entries = await context.stores.readAllEntries({ accountCode, toDate });
  const generatedAt = readClock(context.clock);
  return { ok: true, report: buildAccountStatement({ account: account.value, entries, fromDate, toDate, subaccount, generatedAt }) };
}

async function subaccountBalances(context: LedgerContext, query: unknown): Promise<ReportResult<SubaccountBalancesReport>> {
  const parsed = parseWith(subaccountBalancesQuerySchema, query);
  if (!parsed.ok) return parsed;
  const { accountCode, asOf } = parsed.value;
  const account = await findAccountOrRefuse(context, accountCode, ['accountCode']);
  if (!account.ok) return account;
  const entries = await context.stores.readAllEntries({ accountCode, toDate: asOf });
  return {
    ok: true,
    report: buildSubaccountBalances({ account: account.value, entries, asOf, generatedAt: readClock(context.clock) }),
  };
}

async function incomeStatement(context: LedgerContext, query: unknown): Promise<ReportResult<IncomeStatementReport>> {
  const parsed = parseWith(periodQuerySchema, query);
  if (!parsed.ok) return parsed;
  const { fromDate, toDate } = parsed.value;
  const [accounts, entries] = await Promise.all([
    context.stores.readAccounts(),
    context.stores.readAllEntries({ fromDate, toDate }),
  ]);
  const generatedAt = readClock(context.clock);
  return { ok: true, report: buildIncomeStatement({ accounts, entries, fromDate, toDate, generatedAt }) };
}

async function balanceSheet(context: LedgerContext, query: unknown): Promise<ReportResult<BalanceSheetReport>> {
  const parsed = parseWith(asOfQuerySchema, query);
  if (!parsed.ok) return parsed;
  const { asOf } = parsed.value;
  const [accounts, entries] = await Promise.all([
    context.stores.readAccounts(),
    context.stores.readAllEntries({ toDate: asOf }),
  ]);
  return { ok: true, report: buildBalanceSheet({ accounts, entries, asOf, generatedAt: readClock(context.clock) }) };
}
