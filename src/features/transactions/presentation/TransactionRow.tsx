import { memo } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { AmountLabel, AppText, GroupedRow, spacing, useTheme } from '@/design-system';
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
  const { colors } = useTheme();
  const language = useLanguage();
  const category = useCategoryText()(transaction.category);
  const day = withDay ? formatFullDay(bookedAt, language) : undefined;
  return (
    <GroupedRow isFirst={isFirst} isLast={isLast}>
      <Pressable
        testID={`transaction-${id}`}
        accessibilityRole="button"
        onPress={() => {
          onOpen(id);
        }}
        android_ripple={{ color: colors.border }}
        style={({ pressed }) => [
          styles.row,
          pressed && Platform.OS === 'ios' ? { backgroundColor: colors.border } : null,
        ]}
      >
        <View style={styles.names}>
          <AppText>{merchant || description}</AppText>
          <AppText variant="caption" tone="textSecondary">
            {[category, accountName, day].filter(Boolean).join(' · ')}
          </AppText>
        </View>
        <AmountLabel kind="movementInList" money={amount} language={language} />
      </Pressable>
    </GroupedRow>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: spacing.md,
    paddingVertical: spacing.sm + spacing.xs,
    paddingHorizontal: spacing.md,
  },
  names: { flexShrink: 1 },
});
