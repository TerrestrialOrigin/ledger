import { accountOperations } from './accountOperations.js';
import type { LedgerDependencies } from './dependencies.js';
import type { Ledger } from './ledgerApi.js';
import { createLedgerContext } from './ledgerContext.js';
import { postingOperations } from './postingOperations.js';
import { reportOperations } from './reportOperations.js';

/**
 * The composition root: wires the host's stores and the clock and id seams into a ledger. Holds no state of its own;
 * everything lives in the host's stores.
 */
export function createLedger(dependencies: LedgerDependencies): Ledger {
  const context = createLedgerContext(dependencies);
  return {
    ...accountOperations(context),
    ...postingOperations(context),
    ...reportOperations(context),
  };
}
