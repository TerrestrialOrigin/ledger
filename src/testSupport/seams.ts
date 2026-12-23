// Fixed clock and id seams for tests. No imports: integration tests use them with the built package.

export const fixedInstant = '2026-12-23T12:00:00.000Z';

export function createFixedClock(instant: string = fixedInstant): { now(): string } {
  return { now: () => instant };
}

/** Ids `entry-000001`, `entry-000002`, …: sortable, so equal posting times keep insertion order. */
export function createSequentialIds(prefix = 'entry'): { newId(): string } {
  let issued = 0;
  return {
    newId: () => {
      issued += 1;
      return `${prefix}-${String(issued).padStart(6, '0')}`;
    },
  };
}
