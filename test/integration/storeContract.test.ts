// The published store contract against the published memory store, and against stores that break each guarantee.
import { describe, expect, it } from 'vitest';
import { StoreContractViolation, createMemoryLedgerStore, ledgerStoreContract } from '@terrestrialorigin/ledger';
import { brokenStoreCases, checkNamed, storesFrom } from '../../src/testSupport/brokenStores.js';

const makeMemoryStores = storesFrom(createMemoryLedgerStore);

describe('store contract through the published package', () => {
  it('the published memory store passes the published contract', async () => {
    const checks = ledgerStoreContract(makeMemoryStores);
    expect(checks).toHaveLength(10);
    for (const check of checks) {
      await check.run();
    }
  });

  it('the contract fails a store that breaks each guarantee', async () => {
    const cases = brokenStoreCases(makeMemoryStores);
    const brokenChecks = cases.map((broken) => broken.failingCheck).sort();
    expect(brokenChecks).toEqual(ledgerStoreContract(makeMemoryStores).map((check) => check.name).sort());
    for (const broken of cases) {
      const run = checkNamed(ledgerStoreContract(broken.makeStores), broken.failingCheck).run();
      await expect(run, broken.brokenGuarantee).rejects.toBeInstanceOf(StoreContractViolation);
      await expect(run, broken.brokenGuarantee).rejects.toThrow(new RegExp(`^${broken.failingCheck}: `));
    }
  });
});
