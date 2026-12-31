import { useTranslation } from 'react-i18next';

import { ChoiceRow, Group } from '@/design-system';
import { useCategoryText } from '@/i18n/use-category-text';

import { isByAmount, SORTS, type TransactionSort } from '../domain/transaction-filter';
import type { FeedAccount } from '../service/transactions-service';
import { DayRow } from './DayRow';
import { useFilter } from './filter-context';

/** Those of the bank that a person can filter by. */
const CATEGORIES = [
  ...['Groceries', 'Dining', 'Transport', 'Shopping', 'Subscriptions', 'Health'],
  ...['Entertainment', 'Utilities', 'Travel', 'Income', 'Rent', 'Transfer'],
];

export function AccountGroup({ accounts }: { accounts: readonly FeedAccount[] }) {
  const { t } = useTranslation();
  const { filter, change } = useFilter();
  const choices = [{ id: null, name: t('transactions.filter.allAccounts') }, ...accounts];
  return (
    <Group title={t('transactions.filter.account')} accessibilityRole="radiogroup">
      {choices.map(({ id, name }) => (
        <ChoiceRow
          key={id ?? 'all'}
          testID={`filter-account-${id ?? 'all'}`}
          label={name}
          selected={filter.accountId === id}
          onSelect={() => {
            change({ accountId: id });
          }}
        />
      ))}
    </Group>
  );
}

export function DateGroup() {
  const { t } = useTranslation();
  const { filter, change } = useFilter();
  return (
    <Group title={t('transactions.filter.dates')}>
      <DayRow
        testID="filter-from"
        label={t('transactions.filter.from')}
        day={filter.from}
        latest={filter.through}
        onChange={(from) => {
          change({ from });
        }}
      />
      <DayRow
        testID="filter-through"
        label={t('transactions.filter.through')}
        day={filter.through}
        earliest={filter.from}
        onChange={(through) => {
          change({ through });
        }}
      />
    </Group>
  );
}

const SORT_TEXT = {
  newest: 'transactions.filter.newest',
  oldest: 'transactions.filter.oldest',
  largest: 'transactions.filter.largest',
  smallest: 'transactions.filter.smallest',
} as const satisfies Record<TransactionSort, string>;

/** Amounts are in order only inside one account, so without one those two are not offered. */
export function SortGroup() {
  const { t } = useTranslation();
  const { filter, change } = useFilter();
  const hasAccount = filter.accountId !== null;
  const sort = !hasAccount && isByAmount(filter.sort) ? 'newest' : filter.sort;
  return (
    <Group
      title={t('transactions.filter.sort')}
      accessibilityRole="radiogroup"
      {...(!hasAccount && { footer: t('transactions.filter.amountNeedsAccount') })}
    >
      {SORTS.filter((choice) => hasAccount || !isByAmount(choice)).map((choice) => (
        <ChoiceRow
          key={choice}
          testID={`filter-sort-${choice}`}
          label={t(SORT_TEXT[choice])}
          selected={sort === choice}
          onSelect={() => {
            change({ sort: choice });
          }}
        />
      ))}
    </Group>
  );
}

export function CategoryGroup() {
  const { t } = useTranslation();
  const textOf = useCategoryText();
  const { filter, change } = useFilter();
  const toggle = (category: string) => {
    const others = filter.categories.filter((chosen) => chosen !== category);
    const isNew = others.length === filter.categories.length;
    // Always in the same order, so that the same choice is the same filter.
    change({ categories: isNew ? [...others, category].sort() : others });
  };
  return (
    <Group title={t('transactions.filter.categories')}>
      {CATEGORIES.map((category) => (
        <ChoiceRow
          key={category}
          testID={`filter-category-${category}`}
          isOneOfMany
          label={textOf(category)}
          selected={filter.categories.includes(category)}
          onSelect={() => {
            toggle(category);
          }}
        />
      ))}
    </Group>
  );
}
