// The consignment gallery's default chart of accounts (research report §2.2): 40 accounts.
// Type-only imports: usable with the built package too.
import type { Account, AccountInput } from '../accounts/accountSchema.js';

export const galleryChart: readonly AccountInput[] = [
  { code: '1000', name: 'Bank — operating', type: 'asset' },
  { code: '1010', name: 'Cash on hand', type: 'asset' },
  { code: '1050', name: 'Card processor clearing (Square)', type: 'asset' },
  { code: '1100', name: 'Accounts receivable', type: 'asset' },
  { code: '1150', name: 'Due from artists', type: 'asset' },
  { code: '1200', name: 'Inventory — gallery-owned art', type: 'asset' },
  { code: '1210', name: 'Framing and supplies inventory', type: 'asset' },
  { code: '1300', name: 'Prepaid expenses', type: 'asset' },
  { code: '1500', name: 'Furniture, fixtures and equipment', type: 'asset' },
  { code: '1550', name: 'Accumulated depreciation', type: 'asset', contra: true },
  { code: '2000', name: 'Accounts payable', type: 'liability' },
  { code: '2100', name: 'Due to artists (consignment payable)', type: 'liability', description: 'One sub-account per artist' },
  { code: '2200', name: 'Sales tax payable', type: 'liability' },
  { code: '2300', name: 'Customer deposits', type: 'liability' },
  { code: '2310', name: 'Gift cards outstanding', type: 'liability' },
  { code: '2400', name: 'Credit card payable', type: 'liability' },
  { code: '2500', name: 'Payroll liabilities', type: 'liability' },
  { code: '2700', name: 'Loans payable', type: 'liability' },
  { code: '3000', name: "Owner's capital", type: 'equity' },
  { code: '3100', name: "Owner's drawings", type: 'equity', contra: true },
  { code: '3900', name: 'Retained earnings', type: 'equity' },
  { code: '4000', name: 'Commission income — consigned sales', type: 'income' },
  { code: '4100', name: 'Sales — gallery-owned art', type: 'income' },
  { code: '4200', name: 'Framing and services income', type: 'income' },
  { code: '4300', name: 'Card surcharge income', type: 'income' },
  { code: '4400', name: 'Delivery and installation income', type: 'income' },
  { code: '4900', name: 'Sales returns and allowances', type: 'income', contra: true },
  { code: '5000', name: 'Cost of goods sold — gallery-owned art', type: 'expense' },
  { code: '5100', name: 'Framing materials', type: 'expense' },
  { code: '6000', name: 'Card processing fees', type: 'expense' },
  { code: '6100', name: 'Rent', type: 'expense' },
  { code: '6200', name: 'Utilities', type: 'expense' },
  { code: '6300', name: 'Insurance (including consigned works)', type: 'expense' },
  { code: '6400', name: 'Advertising and marketing', type: 'expense' },
  { code: '6500', name: 'Openings and events', type: 'expense' },
  { code: '6600', name: 'Wages', type: 'expense' },
  { code: '6700', name: 'Supplies', type: 'expense' },
  { code: '6800', name: 'Software and subscriptions', type: 'expense' },
  { code: '6900', name: 'Bank charges', type: 'expense' },
  { code: '7000', name: 'Depreciation', type: 'expense' },
];

/** The chart as stored accounts (contra false and active true unless the template says otherwise). */
export function galleryAccounts(): readonly Account[] {
  return galleryChart.map((input) => ({ ...input, contra: input.contra ?? false, active: input.active ?? true }));
}
