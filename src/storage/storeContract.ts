import { accountUpdateCheck, createIfAbsentCheck } from './contract/accountChecks.js';
import { toStoreContractCheck } from './contract/contractSupport.js';
import type { CheckDefinition, LedgerStoresFactory, StoreContractCheck } from './contract/contractSupport.js';
import { accountFilterCheck, dateFilterCheck, orderingCheck, pagingCheck } from './contract/journalListingChecks.js';
import { appendOnlyCheck, roundTripCheck, uniqueReversalCheck, uniqueSourceKeyCheck } from './contract/journalWriteChecks.js';

const checkDefinitions: readonly CheckDefinition[] = [
  roundTripCheck,
  uniqueSourceKeyCheck,
  uniqueReversalCheck,
  appendOnlyCheck,
  orderingCheck,
  dateFilterCheck,
  accountFilterCheck,
  pagingCheck,
  createIfAbsentCheck,
  accountUpdateCheck,
];

/**
 * The guarantees every host store must keep, as named async checks with no test-runner dependency. `makeStores` must
 * return fresh, empty stores for each check. Run each check's `run()` in any test runner; it rejects with a
 * `StoreContractViolation` naming the broken guarantee.
 */
export function ledgerStoreContract(makeStores: LedgerStoresFactory): readonly StoreContractCheck[] {
  return checkDefinitions.map((definition) => toStoreContractCheck(definition, makeStores));
}
