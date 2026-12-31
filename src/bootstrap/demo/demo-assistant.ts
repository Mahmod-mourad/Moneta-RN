import { type Currency, CURRENCIES, Money, sumMoney } from '@/core/money';

import type { DemoAccount, DemoRow } from './demo-data';
import type { DemoBooks } from './demo-transfers';

const WORDS = {
  en: {
    spending: 'This is what you spent last month.',
    balances: 'These are your accounts.',
    script: 'In this demo a script answers, not a model.',
  },
  ar: {
    spending: 'هذا ما أنفقته الشهر الماضي.',
    balances: 'هذه حساباتك.',
    script: 'في هذا العرض يجيب نص مكتوب مسبقًا، وليس نموذجًا.',
  },
};

const plain = (money: Money) => ({ amount: money.toDecimalString(), currency: money.currency });

/** One sum for each currency that is there. */
const totalsOf = (all: readonly Money[]): Money[] =>
  CURRENCIES.flatMap((currency: Currency) => {
    const same = all.filter((money) => money.currency === currency);
    return same.length === 0 ? [] : [sumMoney(same, currency)];
  });

const balances = (accounts: readonly DemoAccount[]) => ({
  accounts: accounts.map(({ name, balance }) => ({ name, ...plain(balance) })),
  totals: totalsOf(accounts.map(({ balance }) => balance)).map(plain),
});

function lastMonth(now: Date): { from: string; to: string } {
  const day = (month: number, date: number) =>
    new Date(Date.UTC(now.getUTCFullYear(), month, date)).toISOString().slice(0, 10);
  return { from: day(now.getUTCMonth() - 1, 1), to: day(now.getUTCMonth(), 0) };
}

function spending(rows: readonly DemoRow[], now: Date) {
  const { from, to } = lastMonth(now);
  const spent = rows.filter(({ amount, bookedAt, category }) => {
    const day = bookedAt.slice(0, 10);
    return amount.isNegative && category !== 'Transfer' && day >= from && day <= to;
  });
  const categories = [...new Set(spent.map(({ category }) => category))];
  const by_category = categories.flatMap((category) => {
    const same = spent.filter((row) => row.category === category);
    return totalsOf(same.map(({ amount }) => amount.negate())).map((sum) => ({
      category,
      payments: same.filter(({ amount }) => amount.currency === sum.currency).length,
      ...plain(sum),
    }));
  });
  const totals = totalsOf(spent.map(({ amount }) => amount.negate())).map(plain);
  return { from, to, category: 'all', totals, by_category };
}

/** The events of the backend's assistant, from a script and from the figures of this demo. */
export function demoAnswer(question: string, { accounts, rows }: DemoBooks, now: Date): string[] {
  const words = /\p{Script=Arabic}/u.test(question) ? WORDS.ar : WORDS.en;
  const isAboutSpending = /spen[dt]|أنفق|صرف|مصروف/iu.test(question);
  const card = isAboutSpending
    ? { tool: 'get_spending', result: spending(rows, now) }
    : { tool: 'get_balances', result: balances(accounts) };
  const text = `${isAboutSpending ? words.spending : words.balances} ${words.script}`;
  return [event('step', { tool: card.tool }), event('answer', { text, cards: [card] })];
}

const event = (name: string, data: object) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
