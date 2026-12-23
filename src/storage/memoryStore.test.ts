import { describe, expect, it } from 'vitest';
import { storesFrom } from '../testSupport/brokenStores.js';
import { createMemoryLedgerStore } from './memoryStore.js';
import { ledgerStoreContract } from './storeContract.js';

describe('memory store', () => {
  it('passes every store contract check', async () => {
    const checks = ledgerStoreContract(storesFrom(createMemoryLedgerStore));
    expect(checks.map((check) => check.name)).toEqual([
      'round trip',
      'unique source key',
      'unique reversal',
      'append-only',
      'ordering',
      'date filter',
      'account filter',
      'paging and limit',
      'accounts create-if-absent',
      'account update',
    ]);
    for (const check of checks) {
      await check.run();
    }
  });

  it('rejects a limit outside 1 to 1,000 and a cursor it did not issue', async () => {
    const store = createMemoryLedgerStore();
    await expect(store.listEntries({ limit: 0 })).rejects.toThrow(RangeError);
    await expect(store.listEntries({ limit: 1001 })).rejects.toThrow(RangeError);
    await expect(store.listEntries({ limit: 10, cursor: 'not a cursor' })).rejects.toThrow('cursor');
    await expect(store.listEntries({ limit: 10, cursor: '{"date":1}' })).rejects.toThrow('cursor');
    await expect(store.updateAccount({ code: '1000', name: 'Bank', type: 'asset', contra: false, active: true })).rejects.toThrow(
      'No account',
    );
  });
});
