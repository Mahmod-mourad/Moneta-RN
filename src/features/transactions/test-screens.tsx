/** For tests: the screens of this feature on real SQLite, with a bank that pages. */
import { ApiError } from '@moneta/networking';
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';

import { createTestQueryClient } from '@/api/test-query-client';
import { toAppError } from '@/api/to-app-error';
import type { Language } from '@/core/language';
import { createI18n } from '@/i18n/create-i18n';

import { createNotesRepository } from './data/notes-repository';
import { createTestFeed, type TestRow } from './data/test-bank';
import { TestNotesBank } from './data/test-notes-bank';
import { FilterProvider } from './presentation/filter-context';
import { TransactionsProvider } from './presentation/transactions-context';
import { transactionsKeys } from './presentation/transactions-keys';
import { PAUSE } from './presentation/use-search';
import { createNotes } from './service/notes';
import {
  type AccountSource,
  createTransactionsService,
  type KnownAccounts,
} from './service/transactions-service';

interface HeaderOptions {
  headerRight?: () => ReactNode;
  headerSearchBarOptions?: { onChangeText: (event: object) => void };
}
/**
 * The header belongs to the navigator, which is not here. Its button is drawn in the screen, and
 * the search field is used through its options.
 */
const mockHeader: { options: HeaderOptions } = { options: {} };
jest.mock('expo-router', () => ({
  ...jest.requireActual<object>('expo-router'),
  Stack: {
    Screen: ({ options }: { options: HeaderOptions }) => {
      if (options.headerSearchBarOptions) mockHeader.options = options;
      return options.headerRight?.() ?? null;
    },
  },
}));

export const OFFLINE = new ApiError({ kind: 'offline' });
export const TOO_MANY = new ApiError({ kind: 'rateLimited', retryAfterMs: null });

const ACCOUNTS = [
  { id: 'a', name: 'Main', currency: 'EUR' },
  { id: 'b', name: 'Dollars', currency: 'USD' },
] as const;

/** What the screen reads from this phone, as the part of a statement that only this one has. */
export const READS = {
  rows: 'LIMIT ?',
  windows: 'FROM feed_windows',
  accounts: 'FROM accounts',
} as const;

type Feed = ReturnType<typeof createTestFeed>;

/** The accounts that have rows. They are in the same bank and the same file, and fail with them. */
function accountsOf({ bank, file }: Feed, isComplete: boolean): AccountSource {
  let known: KnownAccounts | null = null;
  return {
    saved: () =>
      file.failOn === READS.accounts
        ? Promise.reject(new Error(file.error))
        : Promise.resolve(known),
    refresh: () => {
      if (bank.error && bank.failsFor({})) return Promise.reject(toAppError(bank.error) as Error);
      known = { accounts: ACCOUNTS.filter(({ id }) => id in bank.rows), isComplete };
      return Promise.resolve(known);
    },
  };
}

export interface Start {
  rows: Record<string, readonly TestRow[]>;
  /** What the bank throws, for the requests that `failsFor` picks. */
  error?: ApiError;
  failsFor?: Feed['bank']['failsFor'];
  /** False when the person has an account that the app cannot read. */
  isComplete?: boolean;
  language?: Language;
}

/** Notes that go to a bank of their own. `later` never comes by itself. */
function notesOf({ people }: Feed, queries: QueryClient) {
  const notesBank = new TestNotesBank();
  let ids = 0;
  const repository = createNotesRepository({
    send: notesBank.send,
    database: people.current,
    newId: () => `edit-${String((ids += 1))}`,
  });
  const notes = createNotes(repository, {
    onChanged: () => void queries.invalidateQueries({ queryKey: transactionsKeys.saved }),
    later: () => () => undefined,
    random: () => 0,
  });
  return { notesBank, notes };
}

export async function show(children: ReactNode, start: Start) {
  const { rows, error = null, failsFor = () => true, isComplete = true, language = 'en' } = start;
  const feed = createTestFeed();
  Object.assign(feed.bank, { rows, error, failsFor });
  const service = createTransactionsService(feed.repository, accountsOf(feed, isComplete));
  const queries = createTestQueryClient();
  const { notesBank, notes } = notesOf(feed, queries);
  await render(
    <I18nextProvider i18n={createI18n(language)}>
      <QueryClientProvider client={queries}>
        <TransactionsProvider transactions={{ ...service, notes }}>
          <FilterProvider>{children}</FilterProvider>
        </TransactionsProvider>
      </QueryClientProvider>
    </I18nextProvider>,
  );
  return { ...feed, queries, notes, notesBank };
}

export const row = (id: string) => screen.findByTestId(`transaction-${id}`);

export const isGone = (id: string) =>
  waitFor(() => {
    expect(screen.queryByTestId(`transaction-${id}`)).toBeNull();
  });

/** Types one letter after another, faster than the pause. */
export async function type(...texts: string[]) {
  for (const text of texts) {
    await act(() => {
      mockHeader.options.headerSearchBarOptions?.onChangeText({ nativeEvent: { text } });
    });
  }
}

/** Long enough for the search to ask, and for what was asked to arrive. */
export const pause = () => act(() => new Promise((resolve) => setTimeout(resolve, PAUSE + 50)));
