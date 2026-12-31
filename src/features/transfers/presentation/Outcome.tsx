import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, spacing, useAnnounce } from '@/design-system';

import type { TransferReceipt } from '../domain/receipt';

/** What became of it, first on the screen and read aloud. */
export function Outcome({ title, note, testID }: { title: string; note: string; testID: string }) {
  useAnnounce(`${title}. ${note}`);
  return (
    <View testID={testID} style={styles.outcome}>
      <AppText variant="title" accessibilityRole="header">
        {title}
      </AppText>
      <AppText tone="textSecondary">{note}</AppText>
    </View>
  );
}

const RECEIPT_TEXT = {
  pending: { title: 'transfer.status.pending', note: 'transfer.status.pendingNote' },
  completed: { title: 'transfer.status.completed', note: 'transfer.status.completedNote' },
  failed: { title: 'transfer.status.declined', note: 'transfer.status.declinedNote' },
} as const satisfies Record<TransferReceipt['status'], object>;

/** The bank has it: on its way, arrived, or turned down later. */
export function ReceiptOutcome({ status }: Pick<TransferReceipt, 'status'>) {
  const { t } = useTranslation();
  const { title, note } = RECEIPT_TEXT[status];
  return <Outcome testID={`transfer-${status}`} title={t(title)} note={t(note)} />;
}

const styles = StyleSheet.create({
  // In line with the headings of the groups.
  outcome: { gap: spacing.xs, paddingHorizontal: spacing.md },
});
