import type { Account } from '../accounts/accountSchema.js';
import { accepted, problem, refusal } from '../common/problems.js';
import type { Checked } from '../common/problems.js';
import type { CheckedStores } from './checkedStores.js';
import { createCheckedStores } from './checkedStores.js';
import { randomIds, systemClock } from './dependencies.js';
import type { Clock, IdGenerator, LedgerDependencies } from './dependencies.js';

/** What every ledger operation works with: re-validating stores and the two seams. */
export interface LedgerContext {
  readonly stores: CheckedStores;
  readonly clock: Clock;
  readonly ids: IdGenerator;
}

export function createLedgerContext(dependencies: LedgerDependencies): LedgerContext {
  return {
    stores: createCheckedStores({ accounts: dependencies.accounts, journal: dependencies.journal }),
    clock: dependencies.clock ?? systemClock,
    ids: dependencies.ids ?? randomIds,
  };
}

/** The account with `code`, or an `unknownAccount` refusal at `path`. */
export async function findAccountOrRefuse(
  context: LedgerContext,
  code: string,
  path: readonly (string | number)[],
): Promise<Checked<Account>> {
  const accounts = await context.stores.readAccounts();
  const account = accounts.find((candidate) => candidate.code === code);
  return account === undefined
    ? refusal([problem('unknownAccount', `Account ${code} is not in the chart`, path)])
    : accepted(account);
}
