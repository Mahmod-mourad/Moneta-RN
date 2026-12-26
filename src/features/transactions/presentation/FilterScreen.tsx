import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { Button, ScreenContainer } from '@/design-system';

import { activeRules } from '../domain/transaction-filter';
import { AmountRange } from './AmountRange';
import { useFilter } from './filter-context';
import { AccountGroup, CategoryGroup, DateGroup, SortGroup } from './FilterGroups';
import { useKnownAccounts } from './use-known-accounts';

/** On iOS the filter is a sheet without a way back in its header. On Android it has an arrow. */
function Done({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  if (Platform.OS !== 'ios') return null;
  const button = () => (
    <Button
      testID="filter-done"
      kind="secondary"
      isInHeader
      title={t('transactions.filter.done')}
      onPress={onDone}
    />
  );
  return <Stack.Screen options={{ headerRight: button }} />;
}

/** Every choice counts at once, so there is nothing to apply and nothing to lose. */
export function FilterScreen({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const { filter, clear } = useFilter();
  const { accounts } = useKnownAccounts();
  const account = accounts.find(({ id }) => id === filter.accountId);
  return (
    <ScreenContainer testID="screen-filter">
      <Done onDone={onDone} />
      <AccountGroup accounts={accounts} />
      <SortGroup />
      {account && <AmountRange key={account.id} currency={account.currency} />}
      <DateGroup />
      <CategoryGroup />
      {activeRules(filter) === 0 ? null : (
        <Button
          testID="filter-clear"
          kind="secondary"
          title={t('transactions.filter.clear')}
          onPress={clear}
        />
      )}
    </ScreenContainer>
  );
}
