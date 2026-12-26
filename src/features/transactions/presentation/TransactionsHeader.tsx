import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { IconButton, useTheme } from '@/design-system';

import { activeRules, type TransactionFilter } from '../domain/transaction-filter';

export interface TransactionsHeaderProps {
  filter: TransactionFilter;
  onType: (text: string) => void;
  onFilter: () => void;
}

const OFF = { ios: 'line.3.horizontal.decrease', android: 'filter_list' } as const;
const ON = { ios: 'line.3.horizontal.decrease.circle.fill', android: 'filter_alt' } as const;

function FilterButton({ filter, onFilter }: Omit<TransactionsHeaderProps, 'onType'>) {
  const { t } = useTranslation();
  const count = activeRules(filter);
  const label =
    count > 0 ? t('transactions.filter.openActive', { count }) : t('transactions.filter.open');
  return (
    <IconButton testID="open-filter" name={count > 0 ? ON : OFF} label={label} onPress={onFilter} />
  );
}

/** The search field and the filter button, in the header of the platform. */
export function TransactionsHeader({ filter, onType, onFilter }: TransactionsHeaderProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const clear = () => {
    onType('');
  };
  return (
    <Stack.Screen
      options={{
        headerRight: () => <FilterButton filter={filter} onFilter={onFilter} />,
        headerSearchBarOptions: {
          placeholder: t('transactions.search.placeholder'),
          autoCapitalize: 'none',
          hideWhenScrolling: false,
          // Android draws these in its own colours, whatever the header has.
          tintColor: colors.accent,
          textColor: colors.textPrimary,
          hintTextColor: colors.textSecondary,
          headerIconColor: colors.textPrimary,
          onChangeText: ({ nativeEvent }) => {
            onType(nativeEvent.text);
          },
          onCancelButtonPress: clear,
          onClose: clear,
        },
      }}
    />
  );
}
