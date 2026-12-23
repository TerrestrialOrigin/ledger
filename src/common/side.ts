import { z } from 'zod';

export const sides = ['debit', 'credit'] as const;

export type Side = (typeof sides)[number];

export const sideSchema = z.enum(sides);

export function oppositeSide(side: Side): Side {
  return side === 'debit' ? 'credit' : 'debit';
}
