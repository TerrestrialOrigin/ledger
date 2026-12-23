import type { Account } from '../accounts/accountSchema.js';
import { normalSide } from '../accounts/normalSide.js';
import { addMinorOrThrow } from '../common/money.js';
import type { Side } from '../common/side.js';
import type { JournalEntry, JournalLine } from '../journal/entrySchema.js';
import { compareText } from '../storage/journalOrder.js';
import { accountIdentity, entriesThrough, signedLineAmount, sortedCurrencies, sumMinor } from './accumulate.js';
import { reportSchemaVersion } from './reportShapes.js';
import type { SubaccountBalanceRow, SubaccountBalancesReport, SubaccountBalancesSection } from './reportShapes.js';

export interface SubaccountBalancesInput {
  readonly account: Account;
  /** Only lines on `account` count, and entries after `asOf` are ignored. */
  readonly entries: readonly JournalEntry[];
  readonly asOf: string;
  readonly generatedAt: string;
}

type BalancesBySubaccount = Map<string | null, number>;

/** Per currency: the account's balance per sub-account through `asOf`, lines without one under `null`. */
export function buildSubaccountBalances(input: SubaccountBalancesInput): SubaccountBalancesReport {
  const side = normalSide(input.account);
  const balances = new Map<string, BalancesBySubaccount>();
  for (const line of linesOnAccount(input)) {
    const bySubaccount = balances.get(line.currency) ?? new Map<string | null, number>();
    addLine(bySubaccount, line, side);
    balances.set(line.currency, bySubaccount);
  }
  return {
    report: 'subaccountBalances',
    schemaVersion: reportSchemaVersion,
    generatedAt: input.generatedAt,
    ...accountIdentity(input.account),
    normalSide: side,
    asOf: input.asOf,
    sections: sortedCurrencies(balances).map(([currency, bySubaccount]) => toSection(currency, bySubaccount)),
  };
}

function linesOnAccount(input: SubaccountBalancesInput): readonly JournalLine[] {
  return entriesThrough(input.entries, input.asOf).flatMap((entry) =>
    entry.lines.filter((line) => line.accountCode === input.account.code),
  );
}

function addLine(bySubaccount: BalancesBySubaccount, line: JournalLine, side: Side): void {
  const key = line.subaccount ?? null;
  const balance = addMinorOrThrow(bySubaccount.get(key) ?? 0, signedLineAmount(line, side), 'a sub-account balance');
  bySubaccount.set(key, balance);
}

function toSection(currency: string, bySubaccount: BalancesBySubaccount): SubaccountBalancesSection {
  const rows: SubaccountBalanceRow[] = [...bySubaccount]
    .map(([subaccount, balanceMinor]) => ({ subaccount, balanceMinor }))
    .sort(compareRows);
  return { currency, rows, totalMinor: sumMinor(rows.map((row) => row.balanceMinor), 'a sub-account total') };
}

/** Lines without a sub-account first, then sub-accounts in code-unit order. */
function compareRows(left: SubaccountBalanceRow, right: SubaccountBalanceRow): number {
  if (left.subaccount === null || right.subaccount === null) {
    return Number(right.subaccount === null) - Number(left.subaccount === null);
  }
  return compareText(left.subaccount, right.subaccount);
}
