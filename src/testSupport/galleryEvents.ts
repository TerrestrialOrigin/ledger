// The worked gallery example in USD minor units (research report §2.3), plus the few entries around it that the
// scenario needs (opening capital, a stock purchase, a second artist's sale). Type-only imports.
import type { EntryInput } from '../journal/entrySchema.js';
import { credit, debit } from './entryBuilders.js';

export const artistA = 'artist:A';
export const artistB = 'artist:B';

/** E1: consigned 1,000.00 sale, 80.00 tax, 30.00 surcharge, 29.62 fee; 40% commission. */
export const consignedSale: EntryInput = {
  sourceKey: 'square:payment:P1',
  date: '2026-12-01',
  description: 'Consigned sale paid by card',
  references: { saleId: 'sale-1', squarePaymentId: 'P1' },
  lines: [
    debit('1050', 108038),
    debit('6000', 2962),
    credit('2100', 60000, { subaccount: artistA }),
    credit('4000', 40000),
    credit('4300', 3000),
    credit('2200', 8000),
  ],
};

/** E1a: the same sale posted at completion, before Square reports its fee. */
export const consignedSaleBeforeFee: EntryInput = {
  sourceKey: 'square:payment:P1',
  date: '2026-12-01',
  description: 'Consigned sale paid by card (fee pending)',
  lines: [
    debit('1050', 111000),
    credit('2100', 60000, { subaccount: artistA }),
    credit('4000', 40000),
    credit('4300', 3000),
    credit('2200', 8000),
  ],
};

/** E1b: the processing fee, arriving later. */
export const cardFeeLater: EntryInput = {
  sourceKey: 'square:fee:P1',
  date: '2026-12-02',
  description: 'Square processing fee',
  lines: [debit('6000', 2962), credit('1050', 2962)],
};

/** E2: Square pays the net amount out to the bank. */
export const payout: EntryInput = {
  sourceKey: 'square:payout:PO1',
  date: '2026-12-03',
  description: 'Square payout',
  lines: [debit('1000', 108038), credit('1050', 108038)],
};

/** E3: the artist is paid their share. */
export const artistPayment: EntryInput = {
  sourceKey: 'artist-payment:AP1',
  date: '2026-12-15',
  description: 'Payment to artist',
  lines: [debit('2100', 60000, { subaccount: artistA }), credit('1000', 60000)],
};

/** E4a: full refund before the artist is paid; Square keeps its fee. */
export const fullRefund: EntryInput = {
  sourceKey: 'square:refund:R1',
  date: '2026-12-05',
  description: 'Full refund',
  lines: [
    debit('4000', 40000),
    debit('2100', 60000, { subaccount: artistA }),
    debit('4300', 3000),
    debit('2200', 8000),
    credit('1050', 111000),
  ],
};

/** E4b: a 10% allowance on the price, with proportional tax and surcharge. */
export const partialRefund: EntryInput = {
  sourceKey: 'square:refund:R2',
  date: '2026-12-05',
  description: 'Partial refund (10% allowance)',
  lines: [
    debit('4000', 4000),
    debit('2100', 6000, { subaccount: artistA }),
    debit('4300', 300),
    debit('2200', 800),
    credit('1050', 11100),
  ],
};

export const ownerCapital: EntryInput = {
  sourceKey: 'opening:capital',
  date: '2026-11-01',
  description: "Owner's opening capital",
  lines: [debit('1000', 1000000), credit('3000', 1000000)],
};

export const inventoryPurchase: EntryInput = {
  sourceKey: 'purchase:PU1',
  date: '2026-11-05',
  description: 'Gallery buys a piece for its own stock',
  lines: [debit('1200', 22000), credit('1000', 22000)],
};

/** E5: gallery-owned piece sold for 500.00 (tax 40.00, surcharge 15.00, fee 14.58), cost 220.00. */
export const galleryOwnedSale: EntryInput = {
  sourceKey: 'square:payment:P2',
  date: '2026-12-10',
  description: 'Gallery-owned sale paid by card',
  lines: [
    debit('1050', 54042),
    debit('6000', 1458),
    credit('4100', 50000),
    credit('4300', 1500),
    credit('2200', 4000),
    debit('5000', 22000),
    credit('1200', 22000),
  ],
};

/** A second artist's consigned sale: 500.00 at 50% commission, artist share 250.00. */
export const artistBSale: EntryInput = {
  sourceKey: 'square:payment:P3',
  date: '2026-12-12',
  description: 'Consigned sale paid by card',
  lines: [
    debit('1050', 55500),
    credit('2100', 25000, { subaccount: artistB }),
    credit('4000', 25000),
    credit('4300', 1500),
    credit('2200', 4000),
  ],
};

/** E6: remit the period's sales tax (E1 + E5: 80.00 + 40.00). */
export const taxRemittance: EntryInput = {
  sourceKey: 'tax:2026-12',
  date: '2026-12-31',
  description: 'Sales tax remittance',
  lines: [debit('2200', 12000), credit('1000', 12000)],
};
