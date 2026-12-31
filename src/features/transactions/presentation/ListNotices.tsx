import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText, Notice, spacing, useTheme } from '@/design-system';
import { useFailureWords } from '@/i18n/use-failure-words';

import { useWaitingNotes } from './use-notes';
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

function SearchNotice({ shown }: { shown: ShownSearch }) {
  const { t } = useTranslation();
  if (shown.in === 'saved') return <Notice message={t('transactions.search.savedOnly')} />;
  return shown.isCut ? <Notice message={t('transactions.search.cut')} /> : null;
}

function OldData({ source }: Pick<TransactionsViewModel, 'source'>) {
  const { t } = useTranslation();
  const words = useFailureWords();
  const { failure, updatedAt, isAsking, again } = source;
  if (failure === null || updatedAt === null) return null;
  return (
    <Notice
      testID="old-data"
      message={words.above(failure, updatedAt)}
      action={{
        title: t('failure.retry'),
        onPress: () => void again(),
        loading: isAsking,
      }}
    />
  );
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

/** A question can be about a row far down, so the way there is here. */
function NotesNotice({ onOpen }: { onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const { pending, undecided } = useWaitingNotes();
  const [first] = undecided;
  if (first !== undefined) {
    const open = {
      title: t('transactions.notes.openQuestion'),
      onPress: () => {
        onOpen(first);
      },
    };
    const message = t('transactions.notes.questions', { count: undecided.length });
    return <Notice testID="notes-question" message={message} action={open} />;
  }
  if (pending === 0) return null;
  const message = t('transactions.notes.waiting', { count: pending });
  return <Notice testID="notes-waiting" message={message} />;
}

/**
 * What to know about the rows under it, or about why there are none: that they are old, not all of
 * them, or on their way.
 */
export function ListNotices(props: { model: TransactionsViewModel; onOpen: (id: string) => void }) {
  const { model, onOpen } = props;
  const { t } = useTranslation();
  const { feed } = model;
  const { isBusy, shown } = model.search;
  if (isBusy) return <Busy message={t('transactions.search.busy')} />;
  const hasSkipped = shown?.in === 'found' ? shown.hasSkipped : feed.hasSkipped;
  return (
    <>
      <OldData source={model.source} />
      <NotesNotice onOpen={onOpen} />
      {shown === null ? null : <SearchNotice shown={shown} />}
      {feed.isAccountMissing ? <Notice message={t('transactions.unreadableAccount')} /> : null}
      {hasSkipped ? <Notice message={t('transactions.skipped')} /> : null}
      {shown === null ? <HistoryNotice history={feed.history} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  busy: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md },
  words: { flexShrink: 1 },
});
