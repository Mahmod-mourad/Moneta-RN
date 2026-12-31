import type { Money } from '@/core/money';

/** The first and the last day, both included. */
export interface Days {
  readonly from: Date;
  readonly to: Date;
}

export interface SpentOn {
  readonly category: string;
  readonly amount: Money;
  readonly payments: number;
}

export interface Budget {
  readonly category: string;
  readonly limit: Money;
  readonly spent: Money;
}

export interface FoundPayment {
  readonly day: Date;
  readonly merchant: string;
  readonly category: string;
  readonly amount: Money;
}

export interface HelpPage {
  readonly id: string;
  readonly title: string;
  readonly text: string;
}

/**
 * What the bank looked up for an answer. These amounts never passed through the language model, so
 * they are right even when its words are not.
 */
export type Figures =
  | {
      readonly kind: 'balances';
      readonly accounts: readonly { readonly name: string; readonly amount: Money }[];
      readonly totals: readonly Money[];
    }
  | {
      readonly kind: 'spending';
      readonly days: Days;
      /** `null` for all of them. */
      readonly category: string | null;
      readonly totals: readonly Money[];
      readonly byCategory: readonly SpentOn[];
    }
  | {
      readonly kind: 'comparison';
      readonly first: Days;
      readonly second: Days;
      readonly category: string | null;
      /** One for each currency. */
      readonly spent: readonly { readonly first: Money; readonly second: Money }[];
    }
  | { readonly kind: 'budgets'; readonly budgets: readonly Budget[] }
  | {
      readonly kind: 'payments';
      /** The newest of them. */
      readonly payments: readonly FoundPayment[];
      /** How many there are. */
      readonly found: number;
      /** `null` when the bank did not read all of them, so a sum would be too small. */
      readonly spent: readonly Money[] | null;
    }
  | { readonly kind: 'help'; readonly pages: readonly HelpPage[] };

/** What is left of a budget. Below zero when more was spent. */
export const leftOf = ({ limit, spent }: Budget): Money => limit.subtract(spent);
