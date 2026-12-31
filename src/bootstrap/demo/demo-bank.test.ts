/** The whole app without its screens on the bank of the demo: each answer has to fit its checks. */
import ar from '@/locales/ar.json';
import en from '@/locales/en.json';

import { createAppDependencies } from '../create-app-dependencies';
import { createTestPorts } from '../test-ports';
import { createDemoBank } from './demo-bank';

const DRAFT = {
  fromAccountId: 'acc_main',
  amountText: '100.00',
  currency: 'EUR',
  recipientName: 'Sam Weber',
  ibanText: 'DE89370400440532013000',
  reference: '',
} as const;
const PROMPT = () => ({ title: 'title', detail: 'detail', cancel: 'cancel' });

const NO_FILTER = {
  accountId: null,
  from: null,
  through: null,
  categories: [],
  minimum: null,
  maximum: null,
  sort: 'newest',
} as const;

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 20));

let ids = 0;
const newId = () => `00000000-0000-4000-8000-${String((ids += 1)).padStart(12, '0')}`;

async function start() {
  const clock = { now: new Date('2026-12-31T15:00:00Z') };
  const { ports } = createTestPorts({ isSignedIn: false });
  const fetch = createDemoBank(
    () => clock.now,
    () => Promise.resolve(),
  );
  const app = createAppDependencies({
    ...ports,
    isDemo: true,
    bank: { baseUrl: 'https://demo.invalid', newId, fetch },
  });
  await app.auth.session.restore();
  expect(await app.auth.session.signIn('anybody@example.com', 'anything')).toMatchObject({
    type: 'signedIn',
  });
  await app.accounts.refresh();
  const balances = async () =>
    (await app.accounts.overview())?.accounts.map(({ balance }) => balance.toDecimalString());
  return { app, clock, balances };
}

it('has accounts and months of payments that the app can read', async () => {
  const { app, balances } = await start();
  expect(await balances()).toEqual(['4820.35', '1240.50', '12500.00']);
  await app.transactions.refresh();
  await app.transactions.loadOlder();
  const windows = await app.transactions.windows();
  expect(windows).toHaveLength(3);
  expect(await app.transactions.search('starbucks')).toMatchObject({ in: 'found' });
});

it('gives the same payments every time', async () => {
  const [one, other] = await Promise.all([start(), start()]);
  await Promise.all([one.app.transactions.refresh(), other.app.transactions.refresh()]);
  expect(await one.app.transactions.search('lidl')).toEqual(
    await other.app.transactions.search('lidl'),
  );
});

it('takes a transfer once, and it is done a few seconds later', async () => {
  const { app, clock, balances } = await start();
  const { flow } = app.transfers;
  await flow.review(DRAFT);
  flow.setReviewInSight(true);
  await flow.confirm(PROMPT);
  expect(flow.getState().transfer.status).toBe('pending');
  clock.now = new Date(clock.now.getTime() + 5000);
  await flow.refreshPending(new AbortController().signal);
  expect(flow.getState().transfer.status).toBe('completed');
  await app.accounts.refresh();
  expect((await balances())?.[0]).toBe('4720.35');
});

it('asks for a fee when the currency is another one', async () => {
  const { app } = await start();
  await app.transfers.flow.review({ ...DRAFT, currency: 'USD' });
  const { transfer } = app.transfers.flow.getState();
  // 100 dollars are 92 euros, and half a percent is less than the least fee of one euro.
  expect(transfer).toMatchObject({ status: 'awaitingAuth' });
  const quote = transfer.status === 'awaitingAuth' ? transfer.review.quote : null;
  expect([quote?.debit.toDecimalString(), quote?.fee.toDecimalString(), quote?.rate]).toEqual([
    '93.00',
    '1.00',
    '0.920000',
  ]);
});

it('keeps what somebody writes on a payment', async () => {
  const { app } = await start();
  await app.transactions.refresh();
  const [row] = (
    await app.transactions.list({ filter: NO_FILTER, search: null, after: null, limit: 1 })
  ).rows;
  const id = row?.id ?? '';
  const { notes } = app.transactions;
  const none = { note: '', tags: [], category: null };
  await notes.save(id, none, { ...none, note: 'Lunch' });
  await settle();
  expect(await notes.find(id)).toMatchObject({ shown: { note: 'Lunch' }, isPending: false });
});

it('refuses more than there is', async () => {
  const { app } = await start();
  await app.transfers.flow.review({ ...DRAFT, amountText: '9000.00' });
  expect(app.transfers.flow.getState().notice).not.toBeNull();
});

it.each([
  ['How much did I spend last month?', 'spending', /script answers/],
  ['كم رصيدي؟', 'balances', /نص مكتوب/],
])('answers %s with figures, and says that a script does it', async (question, kind, words) => {
  const { app } = await start();
  app.assistant.ask(question);
  await settle();
  const [turn] = app.assistant.getState();
  expect(turn?.progress).toMatchObject({ status: 'answered', answer: { figures: [{ kind }] } });
  expect(turn?.progress).toHaveProperty('answer.text', expect.stringMatching(words));
});

it.each([en.assistant.example.dining, ar.assistant.example.dining])(
  'answers "%s" with dining and nothing else',
  async (question) => {
    const { app } = await start();
    app.assistant.ask(question);
    await settle();
    const [turn] = app.assistant.getState();
    const figures = turn?.progress.status === 'answered' ? turn.progress.answer.figures : [];
    const named = figures.flatMap((figure) =>
      figure.kind === 'spending' ? figure.byCategory.map(({ category }) => category) : [],
    );
    expect(named.length).toBeGreaterThan(0);
    expect(new Set(named)).toEqual(new Set(['Dining']));
  },
);

it.each([
  [en.assistant.example.budgets, /no budgets/],
  [ar.assistant.example.budgets, /لا توجد ميزانيات/],
  [en.assistant.example.quote, /held for a short time/],
  [ar.assistant.example.quote, /لمدة قصيرة/],
])('answers "%s" in words, without figures of something else', async (question, words) => {
  const { app } = await start();
  app.assistant.ask(question);
  await settle();
  const [turn] = app.assistant.getState();
  expect(turn?.progress).toMatchObject({ status: 'answered', answer: { figures: [] } });
  expect(turn?.progress).toHaveProperty('answer.text', expect.stringMatching(words));
});
