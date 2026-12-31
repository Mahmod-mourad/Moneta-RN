import type { Money } from '@/core/money';

export interface Transaction {
  readonly id: string;
  readonly accountId: string;
  readonly bookedAt: Date;
  readonly description: string;
  readonly merchant: string;
  /** The person's choice, or the word of the bank. One that the app does not know is shown as is. */
  readonly category: string;
  readonly amount: Money;
  /** What the person wrote on it is not at the bank yet, or needs a decision of theirs. */
  readonly editState?: 'pending' | 'needsAttention';
}

/** Those of the bank that a person can choose from. */
export const CATEGORIES: readonly string[] = [
  ...['Groceries', 'Dining', 'Transport', 'Shopping', 'Subscriptions', 'Health'],
  ...['Entertainment', 'Utilities', 'Travel', 'Income', 'Rent', 'Transfer'],
];
