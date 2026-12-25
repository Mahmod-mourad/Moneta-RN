import type { Money } from '@/core/money';

export interface Transaction {
  readonly id: string;
  readonly accountId: string;
  readonly bookedAt: Date;
  readonly description: string;
  readonly merchant: string;
  /** The word of the bank. One that the app does not know is shown as it is. */
  readonly category: string;
  readonly amount: Money;
}
