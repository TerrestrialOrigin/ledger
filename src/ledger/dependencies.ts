import { z } from 'zod';
import { LedgerSeamError } from '../common/errors.js';
import { entryIdSchema } from '../journal/entrySchema.js';
import type { AccountStore, JournalStore } from '../storage/ports.js';

/** Where posting times and report times come from. */
export interface Clock {
  /** The current instant as an ISO 8601 string in UTC, e.g. `2026-12-23T10:00:00.000Z`. */
  now(): string;
}

/** Where entry ids come from. */
export interface IdGenerator {
  newId(): string;
}

export interface LedgerDependencies {
  readonly accounts: AccountStore;
  readonly journal: JournalStore;
  /** Default: the system clock. */
  readonly clock?: Clock | undefined;
  /** Default: `globalThis.crypto.randomUUID()`. */
  readonly ids?: IdGenerator | undefined;
}

export const systemClock: Clock = { now: () => new Date().toISOString() };

export const randomIds: IdGenerator = { newId: () => globalThis.crypto.randomUUID() };

const instantSchema = z.iso.datetime();

/** Reads the clock seam and refuses a value the ledger could not store or order. */
export function readClock(clock: Clock): string {
  const instant = clock.now();
  if (!instantSchema.safeParse(instant).success) {
    throw new LedgerSeamError(`The clock returned ${JSON.stringify(instant)}, not an ISO 8601 instant in UTC`);
  }
  return instant;
}

/** Reads the id seam and refuses an id the ledger could not store. */
export function readNewId(ids: IdGenerator): string {
  const id = ids.newId();
  if (!entryIdSchema.safeParse(id).success) {
    throw new LedgerSeamError(`The id generator returned ${JSON.stringify(id)}, not 1 to 200 printable characters`);
  }
  return id;
}
