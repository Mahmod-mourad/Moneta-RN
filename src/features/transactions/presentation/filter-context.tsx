import { createContext, type ReactNode, use, useMemo, useState } from 'react';

import { NO_FILTER, type TransactionFilter } from '../domain/transaction-filter';

interface FilterState {
  readonly filter: TransactionFilter;
  readonly change: (rules: Partial<TransactionFilter>) => void;
  readonly clear: () => void;
}

const FilterContext = createContext<FilterState | null>(null);

/**
 * The filter that the list and the filter screen share. It lives as long as the tab, so it is
 * gone when the person logs out, and after each lock.
 */
export function FilterProvider({ children }: { children: ReactNode }) {
  const [filter, setFilter] = useState(NO_FILTER);
  const state = useMemo(
    () => ({
      filter,
      change: (rules: Partial<TransactionFilter>) => {
        setFilter((before) => ({ ...before, ...rules }));
      },
      clear: () => {
        setFilter(NO_FILTER);
      },
    }),
    [filter],
  );
  return <FilterContext value={state}>{children}</FilterContext>;
}

export function useFilter(): FilterState {
  const state = use(FilterContext);
  if (state === null) throw new Error('FilterProvider is missing above this component');
  return state;
}
