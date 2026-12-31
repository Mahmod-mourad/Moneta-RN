import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { queryFailure } from '@/api/query-failure';
import type { AppFailure } from '@/core/app-error';
import { formatFullDay, formatTime } from '@/core/format-date';
import {
  AmountLabel,
  AppText,
  EmptyView,
  ErrorView,
  Group,
  ScreenContainer,
  spacing,
  ValueRow,
} from '@/design-system';
import { useFailureWords } from '@/i18n/use-failure-words';
import { useCategoryText } from '@/i18n/use-category-text';
import { useLanguage } from '@/i18n/use-language';

import type { Transaction } from '../domain/transaction';
import { NotesGroup } from './NotesGroup';
import { useSpokenTransaction } from './spoken-transaction';
import { useTransactions } from './transactions-context';
import { transactionsKeys } from './transactions-keys';
import { useKnownAccounts } from './use-known-accounts';

function Details({ transaction }: { transaction: Transaction }) {
  const { t } = useTranslation();
  const language = useLanguage();
  const account = useKnownAccounts().accounts.find(({ id }) => id === transaction.accountId);
  const { bookedAt, merchant, description, category, amount, id } = transaction;
  const date = t('date.when', {
    day: formatFullDay(bookedAt, language),
    time: formatTime(bookedAt, language),
  });
  return (
    <>
      <View accessible accessibilityLabel={useSpokenTransaction()(transaction)} style={styles.head}>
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

/** The phone could not be read, or it does not have the transaction. */
function NoDetails({ failure, retry }: { failure: AppFailure | null; retry: () => void }) {
  const { t } = useTranslation();
  const words = useFailureWords();
  if (failure !== null) return <ErrorView {...words.instead(failure)} onRetry={retry} />;
  return (
    <EmptyView
      title={t('transactions.details.missingTitle')}
      message={t('transactions.details.missingMessage')}
    />
  );
}

/** Opened by the id alone, so a link carries no amount and no name. */
export function TransactionScreen({ id, onEdit }: { id: string; onEdit: (id: string) => void }) {
  const service = useTransactions();
  const { data, error, isPending, refetch } = useQuery({
    queryKey: transactionsKeys.one(id),
    queryFn: () => service.find(id),
    staleTime: Infinity,
  });
  if (data) {
    return (
      <ScreenContainer testID="screen-transaction">
        <Details transaction={data} />
        <NotesGroup
          id={id}
          onEdit={() => {
            onEdit(id);
          }}
        />
      </ScreenContainer>
    );
  }
  return (
    <ScreenContainer testID="screen-transaction" scrolls={false}>
      {/* Reading this phone is over in a moment, so until then nothing is drawn. */}
      {isPending ? null : <NoDetails failure={queryFailure(error)} retry={() => void refetch()} />}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  head: { gap: spacing.xs, paddingHorizontal: spacing.md },
});
