import { FlashList, type ListRenderItemInfo } from '@shopify/flash-list';
import { memo, type ReactElement, useCallback, useMemo } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';

import { formatDay } from '@/core/format-date';
import { AppText, spacing, useSideInsets, useVerticalScroll } from '@/design-system';
import { useLanguage } from '@/i18n/use-language';
import { useNearDays } from '@/i18n/use-when';

import type { ListItem } from '../domain/day-rows';
import type { FeedAccount } from '../service/transactions-service';
import { TransactionRow } from './TransactionRow';

export interface TransactionListProps {
  items: readonly ListItem[];
  accounts: readonly FeedAccount[];
  header: ReactElement;
  footer: ReactElement;
  pull: { refreshing: boolean; onRefresh: () => void };
  onOpen: (id: string) => void;
  onNearEnd: () => void;
}

const keyOf = (item: ListItem): string => (item.type === 'day' ? item.day : item.transaction.id);
const typeOf = (item: ListItem): string => item.type;

const DayHeading = memo(function DayHeading({ date }: { date: Date }) {
  const language = useLanguage();
  const near = useNearDays();
  return (
    <AppText variant="headline" accessibilityRole="header" style={styles.day}>
      {formatDay(date, new Date(), language, near)}
    </AppText>
  );
});

function useRenderItem({ items, accounts, onOpen }: TransactionListProps) {
  const names = useMemo(() => new Map(accounts.map(({ id, name }) => [id, name])), [accounts]);
  // An order by amount has no days between the rows.
  const withDay = items[0]?.type === 'transaction';
  return useCallback(
    ({ item }: ListRenderItemInfo<ListItem>) =>
      item.type === 'day' ? (
        <DayHeading date={item.date} />
      ) : (
        <TransactionRow
          transaction={item.transaction}
          isFirst={item.isFirst}
          isLast={item.isLast}
          accountName={names.get(item.transaction.accountId)}
          withDay={withDay}
          onOpen={onOpen}
        />
      ),
    [names, withDay, onOpen],
  );
}

/** Draws only what is on screen, however long the list is. */
export function TransactionList(props: TransactionListProps) {
  const { items, header, footer, pull, onNearEnd } = props;
  const { start, end } = useSideInsets();
  const scroll = useVerticalScroll([
    styles.content,
    { paddingStart: start + spacing.md, paddingEnd: end + spacing.md },
  ]);
  const renderItem = useRenderItem(props);
  return (
    <FlashList
      testID="transaction-list"
      data={items}
      renderItem={renderItem}
      keyExtractor={keyOf}
      getItemType={typeOf}
      ListHeaderComponent={<View style={styles.header}>{header}</View>}
      ListFooterComponent={<View style={styles.footer}>{footer}</View>}
      refreshControl={<RefreshControl {...pull} />}
      onEndReached={onNearEnd}
      onEndReachedThreshold={1}
      contentInsetAdjustmentBehavior="automatic"
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      {...scroll}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.md },
  header: { gap: spacing.sm },
  footer: { paddingTop: spacing.md },
  day: { paddingHorizontal: spacing.md, paddingTop: spacing.lg, paddingBottom: spacing.sm },
});
