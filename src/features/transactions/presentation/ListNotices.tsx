import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText, Notice, spacing, useTheme } from '@/design-system';
import { useWhen } from '@/i18n/use-when';

import type { ShownSearch } from './use-search';
import type { TransactionsViewModel } from './use-transactions-view-model';

function Busy({ message }: { message: string }) {
  const { colors } = useTheme();
  return (
    <View accessible accessibilityRole="progressbar" style={styles.busy}>
      <ActivityIndicator color={colors.accent} />
      <AppText variant="caption" tone="textSecondary" style={styles.words}>
        {message}
      </AppText>
    </View>
  );
}

function SearchNotices({ shown }: { shown: ShownSearch }) {
  const { t } = useTranslation();
  if (shown.in === 'saved') return <Notice message={t('transactions.search.savedOnly')} />;
  return shown.isCut ? <Notice message={t('transactions.search.cut')} /> : null;
}

function HistoryNotice({ history }: Pick<TransactionsViewModel['feed'], 'history'>) {
  const { t } = useTranslation();
  if (history.isLoading) return <Busy message={t('transactions.history')} />;
  if (!history.hasFailed) return null;
  return (
    <Notice
      message={t('transactions.historyFailed')}
      action={{ title: t('failure.retry'), onPress: history.retry }}
    />
  );
}

/** What to know about the rows under it: that they are old, not all of them, or on their way. */
export function ListNotices({ model }: { model: TransactionsViewModel }) {
  const { t } = useTranslation();
  const when = useWhen();
  const { failure, search, feed } = model;
  if (search.isBusy) return <Busy message={t('transactions.search.busy')} />;
  if (search.shown !== null) return <SearchNotices shown={search.shown} />;
  const updatedAt = feed.status?.updatedAt;
  const isOld = failure !== null && updatedAt;
  return (
    <>
      {isOld ? (
        <Notice testID="old-data" message={t('failure.old', { when: when(updatedAt) })} />
      ) : null}
      {feed.status?.hasSkipped === true ? <Notice message={t('transactions.skipped')} /> : null}
      <HistoryNotice history={feed.history} />
    </>
  );
}

const styles = StyleSheet.create({
  busy: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md },
  words: { flexShrink: 1 },
});
