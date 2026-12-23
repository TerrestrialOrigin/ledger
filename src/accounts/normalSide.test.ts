import { describe, expect, it } from 'vitest';
import { normalSide } from './normalSide.js';

describe('normal side', () => {
  it('debit for assets and expenses, credit for the rest, flipped for contra', () => {
    expect(normalSide({ type: 'asset', contra: false })).toBe('debit');
    expect(normalSide({ type: 'expense', contra: false })).toBe('debit');
    expect(normalSide({ type: 'liability', contra: false })).toBe('credit');
    expect(normalSide({ type: 'equity', contra: false })).toBe('credit');
    expect(normalSide({ type: 'income', contra: false })).toBe('credit');
    expect(normalSide({ type: 'asset', contra: true })).toBe('credit');
    expect(normalSide({ type: 'equity', contra: true })).toBe('debit');
    expect(normalSide({ type: 'income', contra: true })).toBe('debit');
  });
});
