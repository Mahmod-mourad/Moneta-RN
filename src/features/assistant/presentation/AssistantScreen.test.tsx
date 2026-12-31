import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { AccessibilityInfo } from 'react-native';

import { createI18n } from '@/i18n/create-i18n';

import { figuresFrom } from '../data/cards';
import { CARDS } from '../data/test-cards';
import type { Answer, LookUp } from '../domain/conversation';
import type { Figures } from '../domain/figures';
import { AssistantError } from '../service/assistant';
import { Chat } from '../service/chat';
import { AssistantScreen } from './AssistantScreen';
import { AssistantProvider } from './chat-context';

interface Open {
  look: (lookUp: LookUp) => void;
  resolve: (answer: Answer) => void;
  reject: (error: Error) => void;
}

const figuresOf = (...names: (keyof typeof CARDS)[]): Figures[] =>
  names.flatMap((name) => figuresFrom(CARDS[name].tool, CARDS[name].result) ?? []);
const answer = (text: string | null, figures: Figures[] = [], hasUnreadable = false): Answer => ({
  text,
  figures,
  hasUnreadable,
});

async function start(language: 'en' | 'ar' = 'en') {
  const asked: string[] = [];
  const open: Open[] = [];
  const chat = new Chat({
    ask: ({ text }, look) =>
      new Promise((resolve, reject) => {
        asked.push(text);
        open.push({ look, resolve, reject });
      }),
  });
  const show = () =>
    render(
      <I18nextProvider i18n={createI18n(language)}>
        <AssistantProvider chat={chat}>
          <AssistantScreen />
        </AssistantProvider>
      </I18nextProvider>,
    );
  const view = await show();
  const answers = (work: (last: Open) => void) =>
    act(async () => {
      const last = open.at(-1);
      if (last === undefined) throw new Error('Nothing was asked');
      work(last);
      await Promise.resolve();
    });
  return { asked, chat, answers, view, show };
}

async function ask(text: string) {
  await fireEvent.changeText(screen.getByTestId('assistant-question'), text);
  await fireEvent.press(screen.getByTestId('assistant-submit'));
}

/** Asks, and gets this answer. */
async function answered(given: Answer, language: 'en' | 'ar' = 'en') {
  const all = await start(language);
  await ask('how much?');
  await all.answers(({ resolve }) => {
    resolve(given);
  });
  return all;
}

it('says who writes the words, and gives examples that can be tapped', async () => {
  const { asked } = await start();
  expect(screen.getByText(/A language model writes the words/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId('assistant-example-1'));
  expect(asked).toEqual(['Which budgets am I over?']);
  expect(screen.queryByText('You can ask')).toBeNull();
});

it('asks once for what was typed, and empties the field', async () => {
  const { asked, answers } = await start();
  expect(screen.getByRole('button', { name: 'Ask' })).toBeDisabled();
  await ask('how much?');
  expect(asked).toEqual(['how much?']);
  expect(screen.getByTestId('assistant-question')).toHaveProp('value', '');
  expect(screen.getByRole('header', { name: 'how much?' })).toBeOnTheScreen();
  await answers(({ look }) => {
    look('spending');
  });
  expect(screen.getByRole('progressbar', { name: 'Adding up what you spent' })).toBeOnTheScreen();
});

it('can be stopped', async () => {
  await start();
  await ask('how much?');
  await fireEvent.press(screen.getByRole('button', { name: 'Stop' }));
  expect(screen.getByText('You stopped this question.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Ask' })).toBeOnTheScreen();
});

it('shows the words and the figures of the bank under them', async () => {
  await answered(answer('You spent €340.40.', figuresOf('spending')));
  expect(screen.getByTestId('assistant-words')).toHaveTextContent('You spent \u2066€340.40\u2069.');
  const group = screen.getByTestId('group');
  expect(group).toHaveTextContent(/Dining9 payments€312\.40.*Fees1 payment€28\.00Total€340\.40/);
  expect(screen.getByText(/Nov 1, 2026 – Nov 30, 2026/)).toBeOnTheScreen();
});

it('names the category once when only one was asked for', async () => {
  const { tool, result } = CARDS.spending;
  const dining = { ...result, category: 'Dining', by_category: result.by_category.slice(0, 1) };
  await answered(answer('Here.', [figuresFrom(tool, dining) as Figures]));
  expect(screen.getByRole('header', { name: 'Spent: Dining' })).toBeOnTheScreen();
  expect(screen.getByTestId('group')).toHaveTextContent('9 payments€312.40');
});

it.each([
  ['balances', /Main€10\.50Savings€100\.00Total€110\.50/],
  ['comparison', /Oct 1.*€400\.00Nov 1.*€312\.40Difference-€87\.60/],
  ['budgets', /€312\.40 of €300\.00 spent€12\.40 over.*€50\.00 of €200\.00 spent€150\.00 left/],
  ['payments', /BakeryGroceries · Dec 3, 2026-€2\.40Spent in all of them€28\.80/],
  ['help', /PricesA price holds for 90 seconds\./],
] as const)('draws %s with the amounts of the bank', async (name, text) => {
  await answered(answer('Here.', figuresOf(name)));
  expect(screen.getByTestId('group')).toHaveTextContent(plain(text));
});

/** Days have spaces that do not break. */
const plain = (text: RegExp) => new RegExp(text.source.replaceAll(' ', '\\s'));

it('shows the figures alone when the words had an amount of their own', async () => {
  await answered(answer(null, figuresOf('balances'), true));
  expect(screen.getByTestId('assistant-no-words')).toHaveTextContent(/did not come from the bank/);
  expect(screen.getByTestId('group')).toHaveTextContent(/€110\.50/);
  expect(screen.getByText(/more figures/)).toBeOnTheScreen();
});

it('asks for other words when there are no figures either', async () => {
  await answered(answer(null));
  expect(screen.getByTestId('assistant-no-words')).toHaveTextContent(/ask in another way/);
});

it('says why there is no answer, and asks the same again', async () => {
  const { asked, answers } = await start();
  await ask('how much?');
  await answers(({ reject }) => {
    reject(new AssistantError('unavailable'));
  });
  expect(screen.getByTestId('assistant-problem')).toHaveTextContent(/works without it/);
  await fireEvent.press(screen.getByRole('button', { name: 'Ask again' }));
  expect(asked).toEqual(['how much?', 'how much?']);
});

it('offers no other try at a bank without an assistant', async () => {
  const { answers } = await start();
  await ask('how much?');
  await answers(({ reject }) => {
    reject(new AssistantError('notOffered'));
  });
  expect(screen.getByTestId('assistant-problem')).toHaveTextContent(/has no assistant/);
  expect(screen.queryByRole('button', { name: 'Ask again' })).toBeNull();
});

it('reads a new answer aloud, and not the old one when the screen is opened again', async () => {
  const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
  const { view, show } = await answered(answer('You spent €340.40.'));
  expect(say).toHaveBeenCalledWith('You spent €340.40.', { queue: true });
  await view.unmount();
  say.mockClear();
  await show();
  expect(screen.getByTestId('assistant-words')).toBeOnTheScreen();
  expect(say).not.toHaveBeenCalled();
});

it('speaks Arabic', async () => {
  await answered(answer('أنفقت 312.40 EUR, 28.00 USD.', figuresOf('spending')), 'ar');
  // The amounts are kept in one piece each, or 312.40 would stand beside USD.
  expect(screen.getByTestId('assistant-words')).toHaveTextContent(
    'أنفقت \u2066312.40 EUR\u2069, \u206628.00 USD\u2069.',
  );
  expect(screen.getByRole('header', { name: 'ما أنفقته' })).toBeOnTheScreen();
  expect(screen.getByTestId('group')).toHaveTextContent(/مطاعم9 عمليات دفع.*رسومعملية دفع واحدة/);
});
