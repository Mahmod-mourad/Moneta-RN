import { normalized, type TransactionFilter } from '../domain/transaction-filter';

/** As text, because a query key cannot hold a `bigint`. */
const keyOf = (filter: TransactionFilter): string =>
  JSON.stringify(normalized(filter), (_name, value: unknown) =>
    typeof value === 'bigint' ? String(value) : value,
  );

const saved = ['transactions', 'saved'] as const;

/** The names of the queries. Everything under `saved` is read from this phone. */
export const transactionsKeys = {
  saved,
  status: [...saved, 'status'] as const,
  one: (id: string) => [...saved, 'one', id] as const,
  list: (filter: TransactionFilter, search: object | null) =>
    [...saved, 'list', keyOf(filter), search] as const,
  accounts: ['transactions', 'accounts'] as const,
  refresh: ['transactions', 'refresh'] as const,
  search: (text: string) => ['transactions', 'search', text] as const,
  history: (filter: TransactionFilter) => ['transactions', 'history', keyOf(filter)] as const,
};
