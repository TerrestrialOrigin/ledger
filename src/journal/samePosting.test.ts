import { describe, expect, it } from 'vitest';
import { credit, debit } from '../testSupport/entryBuilders.js';
import type { EntryBody } from './entrySchema.js';
import { isSamePosting } from './samePosting.js';

const stored: EntryBody = {
  sourceKey: 'square:payment:P1',
  date: '2026-12-01',
  description: 'Consigned sale',
  references: { saleId: 'sale-1', squarePaymentId: 'P1' },
  lines: [debit('1050', 108038, { memo: 'net' }), debit('6000', 2962), credit('2100', 111000, { subaccount: 'artist:A' })],
};

describe('same posting', () => {
  it('differs on any field or line order', () => {
    const [first, second, third] = stored.lines;
    if (first === undefined || second === undefined || third === undefined) throw new Error('fixture needs three lines');
    expect(isSamePosting(stored, { ...stored, references: { squarePaymentId: 'P1', saleId: 'sale-1' } })).toBe(true);
    const variants: readonly EntryBody[] = [
      { ...stored, date: '2026-12-02' },
      { ...stored, description: 'Consigned sale (edited)' },
      { ...stored, references: { saleId: 'sale-2', squarePaymentId: 'P1' } },
      { ...stored, references: { saleId: 'sale-1' } },
      { ...stored, reversesEntryId: 'entry-000001' },
      { ...stored, lines: [second, first, third] },
      { ...stored, lines: [first, second] },
      { ...stored, lines: [{ ...first, amountMinor: 108037 }, { ...second, amountMinor: 2963 }, third] },
      { ...stored, lines: [{ ...first, accountCode: '1000' }, second, third] },
      { ...stored, lines: [{ ...first, side: 'credit' }, second, third] },
      { ...stored, lines: [{ ...first, currency: 'EUR' }, second, third] },
      { ...stored, lines: [first, second, { ...third, subaccount: 'artist:B' }] },
      { ...stored, lines: [{ ...first, memo: 'gross' }, second, third] },
    ];
    for (const variant of variants) {
      expect(isSamePosting(stored, variant), JSON.stringify(variant)).toBe(false);
    }
  });
});
