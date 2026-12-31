import { z } from 'zod';

import { CURRENCIES, Money } from '@/core/money';

import type { LookUp } from '../domain/conversation';
import type { Days, Figures } from '../domain/figures';

class UnreadableCard extends Error {}

/** Exact or not at all. */
function moneyFrom(text: string, code: string): Money {
  const currency = CURRENCIES.find((known) => known === code);
  const money = currency && Money.parse(text, currency);
  if (!money) throw new UnreadableCard('Not an amount');
  return money;
}

/** At noon, so that no change of the clocks moves it to the day before. */
function dayFrom(text: string): Date {
  const [, year, month, day] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text) ?? [];
  if (year === undefined) throw new UnreadableCard('Not a day');
  return new Date(Number(year), Number(month) - 1, Number(day), 12);
}

const amountDto = z.object({ amount: z.string(), currency: z.string() });
const daysDto = z.object({ from: z.string(), to: z.string() });
const amountFrom = ({ amount, currency }: z.infer<typeof amountDto>) => moneyFrom(amount, currency);
const daysFrom = ({ from, to }: z.infer<typeof daysDto>): Days => ({
  from: dayFrom(from),
  to: dayFrom(to),
});

const categoryDto = z.string();
const categoryFrom = (name: string) => (name === 'all' ? null : name);

const balancesDto = z.object({
  accounts: z.array(amountDto.extend({ name: z.string() })),
  totals: z.array(amountDto),
});

function balances(result: unknown): Figures {
  const { accounts, totals } = balancesDto.parse(result);
  return {
    kind: 'balances',
    accounts: accounts.map((account) => ({ name: account.name, amount: amountFrom(account) })),
    totals: totals.map(amountFrom),
  };
}

const spendingDto = daysDto.extend({
  category: categoryDto,
  totals: z.array(amountDto),
  by_category: z.array(
    amountDto.extend({ category: z.string(), payments: z.number().int().nonnegative() }),
  ),
});

function spending(result: unknown): Figures {
  const dto = spendingDto.parse(result);
  return {
    kind: 'spending',
    days: daysFrom(dto),
    category: categoryFrom(dto.category),
    totals: dto.totals.map(amountFrom),
    byCategory: dto.by_category.map((each) => ({
      category: each.category,
      payments: each.payments,
      amount: amountFrom(each),
    })),
  };
}

const comparisonDto = z.object({
  first_period: daysDto,
  second_period: daysDto,
  category: categoryDto,
  comparison: z.array(z.object({ currency: z.string(), first: z.string(), second: z.string() })),
});

function comparison(result: unknown): Figures {
  const dto = comparisonDto.parse(result);
  return {
    kind: 'comparison',
    first: daysFrom(dto.first_period),
    second: daysFrom(dto.second_period),
    category: categoryFrom(dto.category),
    spent: dto.comparison.map(({ currency, first, second }) => ({
      first: moneyFrom(first, currency),
      second: moneyFrom(second, currency),
    })),
  };
}

const budgetsDto = z.object({
  budgets: z.array(
    z.object({
      category: z.string(),
      limit: z.string(),
      spent: z.string(),
      currency: z.string(),
    }),
  ),
});

function budgets(result: unknown): Figures {
  return {
    kind: 'budgets',
    budgets: budgetsDto.parse(result).budgets.map(({ category, limit, spent, currency }) => ({
      category,
      limit: moneyFrom(limit, currency),
      spent: moneyFrom(spent, currency),
    })),
  };
}

const paymentsDto = z.object({
  payments: z.array(
    amountDto.extend({ day: z.string(), merchant: z.string(), category: z.string() }),
  ),
  found: z.number().int().nonnegative(),
  spent: z.array(amountDto).optional(),
});

function payments(result: unknown): Figures {
  const dto = paymentsDto.parse(result);
  return {
    kind: 'payments',
    payments: dto.payments.map((payment) => ({
      day: dayFrom(payment.day),
      merchant: payment.merchant,
      category: payment.category,
      amount: amountFrom(payment),
    })),
    found: dto.found,
    spent: dto.spent?.map(amountFrom) ?? null,
  };
}

const helpDto = z.object({
  pages: z.array(z.object({ id: z.string(), title: z.string(), text: z.string() })),
});

const help = (result: unknown): Figures => ({ kind: 'help', pages: helpDto.parse(result).pages });

/** The tools of the bank, by the names that it has for them. */
const TOOLS = new Map<string, { lookUp: LookUp; read: (result: unknown) => Figures }>([
  ['get_balances', { lookUp: 'balances', read: balances }],
  ['get_spending', { lookUp: 'spending', read: spending }],
  ['compare_spending', { lookUp: 'comparison', read: comparison }],
  ['get_budgets', { lookUp: 'budgets', read: budgets }],
  ['find_payments', { lookUp: 'payments', read: payments }],
  ['search_help', { lookUp: 'help', read: help }],
]);

export const lookUpOf = (tool: string): LookUp => TOOLS.get(tool)?.lookUp ?? 'other';

/** `null` for a tool of a newer bank, and for a card with anything in it that cannot be read exactly. */
export function figuresFrom(tool: string, result: unknown): Figures | null {
  try {
    return TOOLS.get(tool)?.read(result) ?? null;
  } catch (error) {
    if (error instanceof UnreadableCard || error instanceof z.ZodError) return null;
    throw error;
  }
}
