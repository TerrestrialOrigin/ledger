import { describe, expect, it } from 'vitest';
import { brokenStoreCases, checkNamed, storesFrom } from '../testSupport/brokenStores.js';
import type { BrokenStoreCase } from '../testSupport/brokenStores.js';
import { StoreContractViolation } from './contract/contractSupport.js';
import { createMemoryLedgerStore } from './memoryStore.js';
import { ledgerStoreContract } from './storeContract.js';

const cases = brokenStoreCases(storesFrom(createMemoryLedgerStore));

function brokenCase(failingCheck: string): BrokenStoreCase {
  const found = cases.find((candidate) => candidate.failingCheck === failingCheck);
  if (found === undefined) throw new Error(`No broken store for the check ${failingCheck}`);
  return found;
}

async function expectCheckToFail(failingCheck: string): Promise<void> {
  const broken = brokenCase(failingCheck);
  const run = checkNamed(ledgerStoreContract(broken.makeStores), failingCheck).run();
  await expect(run).rejects.toBeInstanceOf(StoreContractViolation);
  await expect(run).rejects.toThrow(new RegExp(`^${failingCheck}: `));
}

describe('store contract', () => {
  it('a store that accepts a duplicate source key fails the unique source key check', async () => {
    await expectCheckToFail('unique source key');
  });

  it('a store that accepts a second reversal fails the unique reversal check', async () => {
    await expectCheckToFail('unique reversal');
  });

  it('a store that returns entries out of order fails the ordering check', async () => {
    await expectCheckToFail('ordering');
  });

  it('a store that returns more than the limit fails the paging and limit check', async () => {
    await expectCheckToFail('paging and limit');
  });

  it('names the check and keeps the cause when the store itself throws', async () => {
    const storeDown = new Error('connection refused');
    const checks = ledgerStoreContract(() => {
      const store = createMemoryLedgerStore();
      return { accounts: store, journal: { ...store, appendEntry: () => Promise.reject(storeDown) } };
    });
    const run = checkNamed(checks, 'round trip').run();
    await expect(run).rejects.toThrow('round trip: the store threw: connection refused');
    await expect(run).rejects.toHaveProperty('cause', storeDown);
  });
});
