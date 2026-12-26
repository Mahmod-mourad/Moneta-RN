import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AmountLabel, AppText, GroupedRow, PressableRow, spacing } from '@/design-system';
import { formatFullDay } from '@/core/format-date';
import { useLanguage } from '@/i18n/use-language';

import type { Transaction } from '../domain/transaction';
import { useCategoryText } from './category-text';

export interface TransactionRowProps {
  transaction: Transaction;
  isFirst: boolean;
  isLast: boolean;
  accountName: string | undefined;
  /** For a list that has no days above its rows. */
  withDay: boolean;
  onOpen: (id: string) => void;
}

/**
 * Who got the money and how much. The rest is on the screen behind it. When the list grows, a row
 * that stays the same is not drawn again.
 */
export const TransactionRow = memo(function TransactionRow(props: TransactionRowProps) {
  const { transaction, isFirst, isLast, accountName, withDay, onOpen } = props;
  const { id, bookedAt, merchant, description, amount } = transaction;
  const language = useLanguage();
  const category = useCategoryText()(transaction.category);
  const day = withDay ? formatFullDay(bookedAt, language) : undefined;
  return (
    <GroupedRow isFirst={isFirst} isLast={isLast}>
      <PressableRow
        testID={`transaction-${id}`}
        accessibilityRole="button"
        onPress={() => {
          onOpen(id);
        }}
        style={styles.row}
      >
        <View style={styles.names}>
          <AppText>{merchant || description}</AppText>
          <AppText variant="caption" tone="textSecondary">
            {[category, accountName, day].filter(Boolean).join(' · ')}
          </AppText>
        </View>
        <AmountLabel kind="movementInList" money={amount} language={language} />
      </PressableRow>
    </GroupedRow>
  );
});

const styles = StyleSheet.create({
  row: {
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 0,
    paddingVertical: spacing.sm + spacing.xs,
  },
  names: { flexShrink: 1 },
});
