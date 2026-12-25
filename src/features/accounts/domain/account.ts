import type { Money } from '@/core/money';

export const ACCOUNT_KINDS = ['current', 'travel', 'savings'] as const;
/** `other` is a kind that this version of the app does not know. */
export type AccountKind = (typeof ACCOUNT_KINDS)[number] | 'other';

export interface Account {
  readonly id: string;
  readonly name: string;
  readonly kind: AccountKind;
  readonly balance: Money;
}

/** The accounts as the bank last gave them. */
export interface AccountsAnswer {
  readonly accounts: readonly Account[];
  readonly updatedAt: Date;
  /** False when the bank sent an account that this app cannot read. */
  readonly isComplete: boolean;
}

export const accountKind = (text: string): AccountKind =>
  ACCOUNT_KINDS.find((kind) => kind === text) ?? 'other';
