import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { formatShortDay } from '@/core/format-date';
import {
  AmountLabel,
  AppText,
  GroupedRow,
  PressableRow,
  spacing,
  useLargeText,
} from '@/design-system';
import { useCategoryText } from '@/i18n/use-category-text';
import { useLanguage } from '@/i18n/use-language';

import type { Transaction } from '../domain/transaction';
import { useSpokenTransaction } from './spoken-transaction';

export interface TransactionRowProps {
  transaction: Transaction;
  isFirst: boolean;
  isLast: boolean;
  accountName: string | undefined;
  /** For an order by amount. It has no days above its rows, and only one account in all of them. */
  withDay: boolean;
  onOpen: (id: string) => void;
}

/** What the person wrote on it is not at the bank. Without words there is nothing to know. */
const MARK = {
  pending: 'transactions.notes.markPending',
  needsAttention: 'transactions.notes.markQuestion',
} as const;

/**
 * Who got the money and how much. The rest is on the screen behind it. When the list grows, a row
 * that stays the same is not drawn again.
 */
export const TransactionRow = memo(function TransactionRow(props: TransactionRowProps) {
  const { transaction, isFirst, isLast, accountName, withDay, onOpen } = props;
  const { id, bookedAt, merchant, description, amount } = transaction;
  const language = useLanguage();
  const category = useCategoryText()(transaction.category);
  const dayOrAccount = withDay ? formatShortDay(bookedAt, language) : accountName;
  const { t } = useTranslation();
  const mark = transaction.editState && t(MARK[transaction.editState]);
  const details = [category, dayOrAccount, mark].filter((detail) => detail !== undefined);
  const spoken = useSpokenTransaction()(transaction, details);
  const isStacked = useLargeText();
  return (
    <GroupedRow isFirst={isFirst} isLast={isLast}>
      <PressableRow
        testID={`transaction-${id}`}
        accessibilityRole="button"
        accessibilityLabel={spoken}
        onPress={() => {
          onOpen(id);
        }}
        style={[styles.row, isStacked && styles.stacked]}
      >
        <View style={isStacked ? null : styles.names}>
          <AppText>{merchant || description}</AppText>
          <AppText variant="caption" tone="textSecondary">
            {details.join(' · ')}
          </AppText>
        </View>
        <View style={isStacked ? null : styles.amount}>
          <AmountLabel kind="movementInList" money={amount} language={language} />
        </View>
      </PressableRow>
    </GroupedRow>
  );
});

const styles = StyleSheet.create({
  row: { flexWrap: 'wrap', rowGap: 0, paddingVertical: spacing.sm + spacing.xs },
  // Long words wrap beside the amount. An amount that needs more than half of the row goes under
  // them. In both places it stays in its column.
  names: { flexGrow: 1, flexShrink: 1, flexBasis: '50%' },
  amount: { marginStart: 'auto' },
  // At the largest sizes the wrapping above is not enough: the name was one letter wide on iOS.
  stacked: { flexDirection: 'column', flexWrap: 'nowrap', alignItems: 'flex-start' },
});
