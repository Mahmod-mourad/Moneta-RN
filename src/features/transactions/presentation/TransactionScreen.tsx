import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { formatFullDay, formatTime } from '@/core/format-date';
import {
  AmountLabel,
  AppText,
  EmptyView,
  Group,
  LoadingView,
  ScreenContainer,
  spacing,
  ValueRow,
} from '@/design-system';
import { useLanguage } from '@/i18n/use-language';

import type { Transaction } from '../domain/transaction';
import { useCategoryText } from './category-text';
import { useTransactions } from './transactions-context';
import { transactionsKeys } from './transactions-keys';
import { useAccountList } from './use-transactions-view-model';

function Details({ transaction }: { transaction: Transaction }) {
  const { t } = useTranslation();
  const language = useLanguage();
  const account = useAccountList().find(({ id }) => id === transaction.accountId);
  const { bookedAt, merchant, description, category, amount, id } = transaction;
  const date = t('date.when', {
    day: formatFullDay(bookedAt, language),
    time: formatTime(bookedAt, language),
  });
  return (
    <>
      <View accessible style={styles.head}>
        <AmountLabel kind="movement" money={amount} language={language} />
        <AppText tone="textSecondary">{merchant || description}</AppText>
      </View>
      <Group title={t('transactions.details.group')}>
        <ValueRow label={t('transactions.details.date')} value={date} />
        {account && <ValueRow label={t('transactions.details.account')} value={account.name} />}
        <ValueRow label={t('transactions.details.category')} value={useCategoryText()(category)} />
        <ValueRow label={t('transactions.details.description')} value={description} />
        <ValueRow label={t('transactions.details.reference')} value={id} />
      </Group>
    </>
  );
}

/** Opened by the id alone, so a link carries no amount and no name. */
export function TransactionScreen({ id }: { id: string }) {
  const { t } = useTranslation();
  const service = useTransactions();
  const { data, isPending } = useQuery({
    queryKey: transactionsKeys.one(id),
    queryFn: () => service.find(id),
    staleTime: Infinity,
  });
  if (data) {
    return (
      <ScreenContainer testID="screen-transaction">
        <Details transaction={data} />
      </ScreenContainer>
    );
  }
  return (
    <ScreenContainer testID="screen-transaction" scrolls={false}>
      {isPending ? (
        <LoadingView message={t('transactions.loading')} />
      ) : (
        <EmptyView
          title={t('transactions.details.missingTitle')}
          message={t('transactions.details.missingMessage')}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  head: { gap: spacing.xs, paddingHorizontal: spacing.md },
});
