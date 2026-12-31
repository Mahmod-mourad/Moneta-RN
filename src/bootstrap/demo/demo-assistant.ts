import { type Currency, CURRENCIES, Money, sumMoney } from '@/core/money';
import ar from '@/locales/ar.json';
import en from '@/locales/en.json';

import type { DemoAccount, DemoRow } from './demo-data';
import type { DemoBooks } from './demo-transfers';

const WORDS = {
  en: {
    spending: 'This is what you spent last month.',
    balances: 'These are your accounts.',
    budgets: 'This demo has no budgets.',
    price:
      'An exchange rate changes all the time, so a price is held for a short time only. Then the app asks for a new one.',
    script: 'In this demo a script answers, not a model.',
  },
  ar: {
    spending: 'هذا ما أنفقته الشهر الماضي.',
    balances: 'هذه حساباتك.',
    budgets: 'لا توجد ميزانيات في هذا العرض.',
    price: 'سعر الصرف يتغير باستمرار، لذلك يُثبَّت السعر لمدة قصيرة فقط، ثم يطلب التطبيق سعرًا جديدًا.',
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

/** The category that a question names in either language, the way the bank writes it. */
function categoryIn(question: string): string | null {
  const text = question.toLowerCase();
  const names = Object.entries(en.transactions.category);
  const arabic: Readonly<Record<string, string>> = ar.transactions.category;
  const named = names.find(
    ([key, name]) => text.includes(name.toLowerCase()) || text.includes(arabic[key] ?? name),
  );
  return named?.[1] ?? null;
}

function spending(rows: readonly DemoRow[], asked: string | null, now: Date) {
  const { from, to } = lastMonth(now);
  const spent = rows.filter(({ amount, bookedAt, category }) => {
    const day = bookedAt.slice(0, 10);
    const isAsked = asked === null ? category !== 'Transfer' : category === asked;
    return amount.isNegative && isAsked && day >= from && day <= to;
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
  return { from, to, category: asked ?? 'all', totals, by_category };
}

type Topic = 'spending' | 'budgets' | 'price' | 'balances';

function topicOf(question: string): Topic {
  if (/budget|ميزاني/iu.test(question)) return 'budgets';
  if (/spen[dt]|أنفق|صرفت|مصروف/iu.test(question)) return 'spending';
  if (/price|سعر/iu.test(question)) return 'price';
  return 'balances';
}

function cardFor(topic: Topic, question: string, { accounts, rows }: DemoBooks, now: Date) {
  if (topic === 'spending') {
    return [{ tool: 'get_spending', result: spending(rows, categoryIn(question), now) }];
  }
  return topic === 'balances' ? [{ tool: 'get_balances', result: balances(accounts) }] : [];
}

/** The events of the backend's assistant, from a script and from the figures of this demo. */
export function demoAnswer(question: string, books: DemoBooks, now: Date): string[] {
  const words = /\p{Script=Arabic}/u.test(question) ? WORDS.ar : WORDS.en;
  const topic = topicOf(question);
  const cards = cardFor(topic, question, books, now);
  const steps = cards.map(({ tool }) => event('step', { tool }));
  return [...steps, event('answer', { text: `${words[topic]} ${words.script}`, cards })];
}

const event = (name: string, data: object) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
