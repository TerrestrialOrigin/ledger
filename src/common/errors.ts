/**
 * Data read back from the host's store breaks a ledger rule (a tampered row, a store that ignores its guarantees).
 * The call fails loudly instead of producing a wrong answer.
 */
export class LedgerStoreDataError extends Error {
  override readonly name = 'LedgerStoreDataError';
}

/** A clock or id seam returned a value the ledger cannot store. */
export class LedgerSeamError extends Error {
  override readonly name = 'LedgerSeamError';
}
