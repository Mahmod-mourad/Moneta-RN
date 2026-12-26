import { FlashList, type ListRenderItemInfo } from '@shopify/flash-list';
import { memo, type ReactElement, useCallback, useMemo } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';

import { formatDay } from '@/core/format-date';
import {
  AppText,
  type PullToRefresh,
  spacing,
  useSideInsets,
  useVerticalScroll,
} from '@/design-system';
import { useLanguage } from '@/i18n/use-language';
import { useNearDays } from '@/i18n/use-when';

import type { ListItem } from '../domain/day-rows';
import type { FeedAccount } from '../service/transactions-service';
import { TransactionRow } from './TransactionRow';

export interface TransactionListProps {
  items: readonly ListItem[];
  accounts: readonly FeedAccount[];
  /** Above the rows. */
  notices: ReactElement;
  footer: ReactElement;
  pull: PullToRefresh;
  onOpen: (id: string) => void;
  onNearEnd: () => void;
}

/**
 * The notices are the first item, and not a header. FlashList keeps the first thing on screen where
 * it is when something arrives above it. If that was a row, a list at its top would leave the top,
 * and hide the payment that was just made. Nothing ever arrives above this item.
 */
const NOTICES = { type: 'notices' } as const;
type Drawn = ListItem | typeof NOTICES;

/**
 * How early older rows are asked for. One screen was too late: a quick scroll came to the end six
 * times before a bank that takes 300 ms had answered (docs/performance.md).
 */
const SCREENS_AHEAD = 3;

const typeOf = (item: Drawn): string => item.type;
function keyOf(item: Drawn): string {
  if (item.type === 'transaction') return item.transaction.id;
  return item.type === 'day' ? item.day : item.type;
}

const DayHeading = memo(function DayHeading({ date }: { date: Date }) {
  const language = useLanguage();
  const near = useNearDays();
  return (
    <AppText variant="headline" accessibilityRole="header" style={styles.day}>
      {formatDay(date, new Date(), language, near)}
    </AppText>
  );
});

function useRenderItem({ items, accounts, notices, onOpen }: TransactionListProps) {
  const names = useMemo(() => new Map(accounts.map(({ id, name }) => [id, name])), [accounts]);
  // An order by amount has no days between the rows.
  const withDay = items[0]?.type === 'transaction';
  return useCallback(
    ({ item }: ListRenderItemInfo<Drawn>) => {
      if (item.type === 'notices') return <View style={styles.notices}>{notices}</View>;
      if (item.type === 'day') return <DayHeading date={item.date} />;
      return (
        <TransactionRow
          transaction={item.transaction}
          isFirst={item.isFirst}
          isLast={item.isLast}
          accountName={names.get(item.transaction.accountId)}
          withDay={withDay}
          onOpen={onOpen}
        />
      );
    },
    [names, notices, withDay, onOpen],
  );
}

/** Draws only what is on screen, however long the list is. */
export function TransactionList(props: TransactionListProps) {
  const { items, footer, pull, onNearEnd } = props;
  const { start, end } = useSideInsets();
  const scroll = useVerticalScroll([
    styles.content,
    { paddingStart: start + spacing.md, paddingEnd: end + spacing.md },
  ]);
  const renderItem = useRenderItem(props);
  const drawn = useMemo((): Drawn[] => [NOTICES, ...items], [items]);
  return (
    <FlashList
      testID="transaction-list"
      data={drawn}
      renderItem={renderItem}
      keyExtractor={keyOf}
      getItemType={typeOf}
      ListFooterComponent={<View style={styles.footer}>{footer}</View>}
      refreshControl={<RefreshControl {...pull} />}
      onEndReached={onNearEnd}
      onEndReachedThreshold={SCREENS_AHEAD}
      contentInsetAdjustmentBehavior="automatic"
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      {...scroll}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.md },
  // Never without a height, or the first row would count as the first thing on screen.
  notices: { gap: spacing.sm, paddingTop: spacing.sm },
  footer: { paddingTop: spacing.md },
  day: { paddingHorizontal: spacing.md, paddingTop: spacing.lg, paddingBottom: spacing.sm },
});
