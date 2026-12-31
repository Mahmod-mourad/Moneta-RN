import { normalized, type TransactionFilter } from '../domain/transaction-filter';

/** As text, because a query key cannot hold a `bigint`. */
const keyOf = (filter: TransactionFilter): string =>
  JSON.stringify(normalized(filter), (_name, value: unknown) =>
    typeof value === 'bigint' ? String(value) : value,
  );

const saved = ['transactions', 'saved'] as const;
const lists = [...saved, 'list'] as const;

/** The names of the queries. Everything under `saved` is read from this phone. */
export const transactionsKeys = {
  saved,
  windows: [...saved, 'windows'] as const,
  accounts: [...saved, 'accounts'] as const,
  one: (id: string) => [...saved, 'one', id] as const,
  notes: (id: string) => [...saved, 'notes', id] as const,
  waitingNotes: [...saved, 'waiting-notes'] as const,
  lists,
  list: (filter: TransactionFilter, search: object | null) =>
    [...lists, { filter: keyOf(filter), search }] as const,
  refresh: ['transactions', 'refresh'] as const,
  older: ['transactions', 'older'] as const,
  search: (text: string) => ['transactions', 'search', text] as const,
  history: (filter: TransactionFilter) => ['transactions', 'history', keyOf(filter)] as const,
};
