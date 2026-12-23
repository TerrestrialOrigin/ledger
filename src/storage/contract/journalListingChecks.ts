import type { JournalEntry } from '../../journal/entrySchema.js';
import { compareJournalOrder } from '../journalOrder.js';
import type { EntryFilter } from '../journalOrder.js';
import type { JournalStore, LedgerStores } from '../ports.js';
import {
  appendAllCreated,
  contractAccounts,
  contractBank,
  contractEntry,
  contractFees,
  contractSales,
  listAllPages,
  sourceKeysOf,
} from './contractFixtures.js';
import type { CheckDefinition, Verdict } from './contractSupport.js';

async function prepareWith(stores: LedgerStores, entries: readonly JournalEntry[], verdict: Verdict): Promise<JournalStore> {
  await stores.accounts.createAccounts(contractAccounts);
  await appendAllCreated(stores.journal, entries, verdict);
  return stores.journal;
}

function entryOnDay(day: number): JournalEntry {
  return contractEntry({ sourceKey: `contract:day:${day}`, date: `2026-03-0${day}`, postedAt: `2026-03-0${day}T10:00:00.000Z` });
}

/** Entries on four consecutive days, in day order, with source keys `contract:day:1` to `contract:day:4`. */
function entriesOnFourDays(): readonly [JournalEntry, JournalEntry, JournalEntry, JournalEntry] {
  return [entryOnDay(1), entryOnDay(2), entryOnDay(3), entryOnDay(4)];
}

async function requireListed(
  journal: JournalStore,
  query: { readonly filter: EntryFilter; readonly limit: number },
  expected: readonly JournalEntry[],
  verdict: Verdict,
): Promise<void> {
  const listed = await listAllPages(journal, query.filter, query.limit, verdict);
  verdict.require(
    sourceKeysOf(listed) === sourceKeysOf(expected),
    `listing ${JSON.stringify(query.filter)} with limit ${query.limit} gave [${sourceKeysOf(listed)}], expected [${sourceKeysOf(expected)}]`,
  );
}

export const orderingCheck: CheckDefinition = {
  name: 'ordering',
  exercise: async (stores, verdict) => {
    const entries = [
      contractEntry({ sourceKey: 'contract:order:1', date: '2026-03-02', postedAt: '2026-03-01T09:00:00.000Z' }),
      contractEntry({ sourceKey: 'contract:order:2', date: '2026-03-01', postedAt: '2026-03-01T12:00:00.000Z' }),
      contractEntry({ sourceKey: 'contract:order:3', date: '2026-03-01', postedAt: '2026-03-01T08:00:00.000Z' }),
      contractEntry({ sourceKey: 'contract:order:4', date: '2026-03-01', postedAt: '2026-03-01T12:00:00.000Z' }),
      contractEntry({ sourceKey: 'contract:order:5', date: '2026-02-28', postedAt: '2026-03-01T13:00:00.000Z' }),
    ];
    const journal = await prepareWith(stores, entries, verdict);
    const expected = [...entries].sort(compareJournalOrder);
    await requireListed(journal, { filter: {}, limit: 1000 }, expected, verdict);
  },
};

export const dateFilterCheck: CheckDefinition = {
  name: 'date filter',
  exercise: async (stores, verdict) => {
    const [first, second, third, fourth] = entriesOnFourDays();
    const journal = await prepareWith(stores, [first, second, third, fourth], verdict);
    await requireListed(journal, { filter: { fromDate: '2026-03-02', toDate: '2026-03-03' }, limit: 1000 }, [second, third], verdict);
    await requireListed(journal, { filter: { fromDate: '2026-03-03' }, limit: 1000 }, [third, fourth], verdict);
    await requireListed(journal, { filter: { toDate: '2026-03-02' }, limit: 1000 }, [first, second], verdict);
  },
};

export const accountFilterCheck: CheckDefinition = {
  name: 'account filter',
  exercise: async (stores, verdict) => {
    const sale = contractEntry({ sourceKey: 'contract:account:sale', creditAccountCode: contractSales.code });
    const fee = contractEntry({ sourceKey: 'contract:account:fee', creditAccountCode: contractFees.code, postedAt: '2026-03-01T11:00:00.000Z' });
    const journal = await prepareWith(stores, [sale, fee], verdict);
    await requireListed(journal, { filter: { accountCode: contractSales.code }, limit: 1000 }, [sale], verdict);
    await requireListed(journal, { filter: { accountCode: contractFees.code }, limit: 1000 }, [fee], verdict);
    await requireListed(journal, { filter: { accountCode: contractBank.code }, limit: 1000 }, [sale, fee], verdict);
  },
};

export const pagingCheck: CheckDefinition = {
  name: 'paging and limit',
  exercise: async (stores, verdict) => {
    const entries = [...entriesOnFourDays(), entryOnDay(5)];
    const journal = await prepareWith(stores, entries, verdict);
    for (const limit of [1, 2, 3]) {
      await requireListed(journal, { filter: {}, limit }, entries, verdict);
    }
    await requireListed(journal, { filter: { fromDate: '2026-03-02' }, limit: 2 }, entries.slice(1), verdict);
  },
};
