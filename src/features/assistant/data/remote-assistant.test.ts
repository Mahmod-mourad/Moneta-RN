import { ApiError, type ApiFailure, type Send, type ServerEvent } from '@moneta/networking';

import { Money } from '@/core/money';

import type { LookUp } from '../domain/conversation';
import { AssistantError } from '../service/assistant';
import { figuresFrom } from './cards';
import { createRemoteAssistant } from './remote-assistant';
import { CARDS } from './test-cards';

const QUESTION = { text: 'how much?', earlier: [{ question: 'hi', answer: 'hello' }] };
const eur = (minor: bigint) => Money.of(minor, 'EUR');

/** Asks a bank that says these events, or fails. */
function ask(says: readonly ServerEvent[] | Error) {
  const sent: { path: readonly string[]; body: unknown }[] = [];
  const looked: LookUp[] = [];
  const send: Send = ({ path, body, onEvent, parse }) => {
    sent.push({ path, body });
    if (says instanceof Error) return Promise.reject(says);
    says.forEach((event) => onEvent?.(event));
    try {
      return Promise.resolve(parse(says));
    } catch {
      return Promise.reject(new ApiError({ kind: 'decoding', field: null }));
    }
  };
  const assistant = createRemoteAssistant({ send, timeZone: () => 'Africa/Cairo' });
  const answer = assistant.ask(
    QUESTION,
    (lookUp) => looked.push(lookUp),
    new AbortController().signal,
  );
  return { answer, sent, looked };
}

const step = (tool: string) => ({ name: 'step', data: { tool } });
const final = (text: string | null, cards: readonly object[]) => ({
  name: 'answer',
  data: { text, cards },
});

it('sends the question with what came before and the time zone', () => {
  const { sent } = ask([final('Hi', [])]);
  expect(sent).toEqual([
    {
      path: ['assistant', 'questions'],
      body: {
        question: 'how much?',
        timeZone: 'Africa/Cairo',
        earlier: [{ question: 'hi', answer: 'hello' }],
      },
    },
  ]);
});

it('tells each look-up, also one that it does not know, and then answers', async () => {
  const { answer, looked } = ask([
    step('get_spending'),
    step('read_minds'),
    { name: 'news', data: 1 },
    final('You spent a lot.', [CARDS.spending]),
  ]);
  await expect(answer).resolves.toMatchObject({
    text: 'You spent a lot.',
    figures: [{ kind: 'spending', totals: [eur(34_040n)] }],
    hasUnreadable: false,
  });
  expect(looked).toEqual(['spending', 'other']);
});

it.each([
  ['an unknown tool', { tool: 'read_minds', result: {} }],
  [
    'a currency that the app does not know',
    {
      tool: 'get_balances',
      result: { accounts: [], totals: [{ amount: '1.00', currency: 'XXX' }] },
    },
  ],
  [
    'an amount that is not exact',
    {
      tool: 'get_balances',
      result: { accounts: [], totals: [{ amount: '1.005', currency: 'EUR' }] },
    },
  ],
  ['a missing field', { tool: 'get_budgets', result: {} }],
])('leaves out a card with %s, and says that something is missing', async (_what, card) => {
  const { answer } = ask([final(null, [card, CARDS.help])]);
  await expect(answer).resolves.toMatchObject({
    text: null,
    figures: [{ kind: 'help' }],
    hasUnreadable: true,
  });
});

const failure = (kind: ApiFailure['kind']) => new ApiError({ kind } as ApiFailure);

it.each([
  [[{ name: 'problem', data: { code: 'assistant_busy', message: '' } }], 'busy'],
  [[{ name: 'problem', data: { code: 'assistant_unavailable', message: '' } }], 'unavailable'],
  // The line closed before the end.
  [[step('get_spending')], 'unknown'],
  [[], 'unknown'],
  [failure('notFound'), 'notOffered'],
  [failure('rateLimited'), 'enoughAsked'],
  [failure('server'), 'unavailable'],
  [failure('offline'), 'offline'],
  [failure('timeout'), 'timeout'],
  [failure('validation'), 'unknown'],
] as const)('says why there is no answer after %j: %s', async (says, problem) => {
  const { answer } = ask(says);
  await expect(answer).rejects.toEqual(new AssistantError(problem));
});

it('lets a call that was given up go as it is', async () => {
  const given = Object.assign(new Error('given up'), { name: 'AbortError' });
  const { answer } = ask(given);
  await expect(answer).rejects.toBe(given);
});

describe('the figures', () => {
  const read = ({ tool, result }: { tool: string; result: unknown }) => figuresFrom(tool, result);

  it('keeps every amount as money', () => {
    expect(read(CARDS.balances)).toEqual({
      kind: 'balances',
      accounts: [
        { name: 'Main', amount: eur(1_050n) },
        { name: 'Savings', amount: eur(10_000n) },
      ],
      totals: [eur(11_050n)],
    });
    expect(read(CARDS.budgets)).toEqual({
      kind: 'budgets',
      budgets: [
        { category: 'Dining', limit: eur(30_000n), spent: eur(31_240n) },
        { category: 'Travel', limit: eur(20_000n), spent: eur(5_000n) },
      ],
    });
  });

  it('reads days as days of the calendar here, and "all" as no category', () => {
    expect(read(CARDS.spending)).toMatchObject({
      category: null,
      days: { from: new Date(2026, 10, 1, 12), to: new Date(2026, 10, 30, 12) },
    });
    expect(read(CARDS.comparison)).toMatchObject({
      category: 'Dining',
      second: { from: new Date(2026, 10, 1, 12) },
      spent: [{ first: eur(40_000n), second: eur(31_240n) }],
    });
  });

  it('has no sum when the bank did not read all payments', () => {
    expect(read(CARDS.payments)).toMatchObject({ found: 12, spent: [eur(2_880n)] });
    const part = { ...CARDS.payments.result, spent: undefined };
    expect(figuresFrom('find_payments', part)).toMatchObject({ spent: null });
  });

  it('refuses a day that is none', () => {
    const result = { ...CARDS.spending.result, from: 'yesterday' };
    expect(figuresFrom('get_spending', result)).toBeNull();
  });
});
