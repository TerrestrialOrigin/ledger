// A ledger over the memory store with fixed seams and the gallery chart, for unit specs.
import type { AccountInput } from '../accounts/accountSchema.js';
import { createLedger } from '../ledger/createLedger.js';
import type { Ledger } from '../ledger/ledgerApi.js';
import { createMemoryLedgerStore } from '../storage/memoryStore.js';
import type { MemoryLedgerStore } from '../storage/memoryStore.js';
import type { JournalStore } from '../storage/ports.js';
import { galleryChart } from './galleryChart.js';
import { createFixedClock, createSequentialIds } from './seams.js';

export interface TestLedgerOptions {
  /** Default: the gallery chart. An empty array skips setting up a chart. */
  readonly chart?: readonly AccountInput[];
  /** Wraps the journal the ledger sees (the returned `store` stays unwrapped). */
  readonly wrapJournal?: (journal: JournalStore) => JournalStore;
}

export interface TestLedger {
  readonly ledger: Ledger;
  readonly store: MemoryLedgerStore;
}

export async function createTestLedger(options: TestLedgerOptions = {}): Promise<TestLedger> {
  const store = createMemoryLedgerStore();
  const journal = options.wrapJournal === undefined ? store : options.wrapJournal(store);
  const ledger = createLedger({ accounts: store, journal, clock: createFixedClock(), ids: createSequentialIds() });
  const chart = options.chart ?? galleryChart;
  if (chart.length > 0) {
    const ensured = await ledger.ensureAccounts(chart);
    if (!ensured.ok) throw new Error(`The test chart was refused: ${JSON.stringify(ensured.problems)}`);
  }
  return { ledger, store };
}
