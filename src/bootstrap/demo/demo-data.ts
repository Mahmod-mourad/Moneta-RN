/** What the bank inside the demo knows. The same days always have the same payments. */
import { type Currency, Money } from '@/core/money';

export interface DemoAccount {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  readonly balance: Money;
}

export interface DemoRow {
  readonly id: string;
  readonly accountId: string;
  readonly bookedAt: string;
  readonly description: string;
  readonly merchant: string;
  readonly category: string;
  readonly amount: Money;
}

const DAY = 86_400_000;
const DAYS = 200;

/** The shop, its category, and the smallest and the largest payment in cents. */
type Shop = readonly [merchant: string, category: string, least: number, most: number];

const SHOPS: Readonly<Record<string, readonly Shop[]>> = {
  acc_main: [
    ['Lidl', 'Groceries', 850, 7400],
    ['Carrefour', 'Groceries', 1200, 9800],
    ['Starbucks', 'Dining', 320, 1150],
    ['Zooba', 'Dining', 900, 3400],
    ['Uber', 'Transport', 480, 2600],
    ['Metro', 'Transport', 150, 320],
    ['Pharmacy', 'Health', 600, 4200],
    ['Amazon', 'Shopping', 1100, 12900],
  ],
  acc_travel: [
    ['Hilton', 'Travel', 9000, 21000],
    ['Emirates', 'Travel', 15000, 42000],
    ['Shake Shack', 'Dining', 1200, 3800],
  ],
};

/** On one day of the month: the shop, its category, the day and the cents. */
const MONTHLY = [
  ['Employer', 'Income', 1, 325000n],
  ['City Homes', 'Rent', 3, -98000n],
  ['Vodafone', 'Utilities', 8, -2999n],
  ['Netflix', 'Entertainment', 12, -1399n],
] as const;

export const demoAccounts = (): DemoAccount[] => [
  account('acc_main', 'Main Account', 'current', Money.of(482_035n, 'EUR')),
  account('acc_travel', 'Travel Card', 'travel', Money.of(124_050n, 'USD')),
  account('acc_savings', 'Savings', 'savings', Money.of(1_250_000n, 'EUR')),
];

const account = (id: string, name: string, type: string, balance: Money): DemoAccount => ({
  id,
  name,
  type,
  balance,
});

/** Spreads the numbers of the days so that they look like no pattern. Always the same one. */
function scatter(seed: number): number {
  const mixed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d);
  return (mixed ^ (mixed >>> 12)) >>> 0;
}

function shopRow(accountId: string, midnight: number, turn: number, currency: Currency): DemoRow {
  const shops = SHOPS[accountId] ?? [];
  const seed = scatter(Math.round(midnight / DAY) * 7 + turn * 131 + accountId.length);
  const [merchant, category, least, most] = shops[seed % shops.length] ?? ['Shop', 'Other', 1, 2];
  const cents = least + (scatter(seed + 1) % (most - least));
  const at = midnight + 8 * 3_600_000 + (scatter(seed + 2) % (12 * 3_600)) * 1000;
  return {
    id: `tx_${accountId}_${String(midnight / DAY)}_${String(turn)}`,
    accountId,
    bookedAt: new Date(at).toISOString(),
    description: 'Card payment',
    merchant,
    category,
    amount: Money.of(-BigInt(cents), currency),
  };
}

function monthlyRows(midnight: number): DemoRow[] {
  const day = new Date(midnight).getUTCDate();
  return MONTHLY.filter(([, , on]) => on === day).map(([merchant, category, , cents]) => ({
    id: `tx_acc_main_${String(midnight / DAY)}_${category}`,
    accountId: 'acc_main',
    bookedAt: new Date(midnight + 6 * 3_600_000).toISOString(),
    description: category === 'Income' ? 'Salary' : 'Direct debit',
    merchant,
    category,
    amount: Money.of(cents, 'EUR'),
  }));
}

/** Every payment of the last 200 days, the newest first. */
export function demoRows(now: Date): DemoRow[] {
  const today = Math.floor(now.getTime() / DAY) * DAY;
  const rows = Array.from({ length: DAYS }, (_, back) => today - back * DAY).flatMap((midnight) => [
    shopRow('acc_main', midnight, 1, 'EUR'),
    shopRow('acc_main', midnight, 2, 'EUR'),
    ...((midnight / DAY) % 4 === 0 ? [shopRow('acc_travel', midnight, 1, 'USD')] : []),
    ...monthlyRows(midnight),
  ]);
  return rows
    .filter(({ bookedAt }) => bookedAt <= now.toISOString())
    .sort((one, other) => other.bookedAt.localeCompare(one.bookedAt));
}
