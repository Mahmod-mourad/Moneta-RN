import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, spacing, useAnnounce } from '@/design-system';

import type { TransferReview } from '../domain/quote';
import type { Refusal, TransferReceipt } from '../domain/receipt';
import { FlowNotices } from './FlowNotices';
import { ReceiptPaper, ReviewPaper } from './TransferPaper';
import { useFlowState, useTransfers } from './transfers-context';
import { usePending } from './use-pending';
import { REFUSAL_TEXT } from './words';

/** What became of it, first on the screen and read aloud. */
function Outcome({ title, note, testID }: { title: string; note: string; testID: string }) {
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

function StartOver({ kind = 'primary' }: { kind?: 'primary' | 'secondary' }) {
  const { t } = useTranslation();
  const { flow } = useTransfers();
  return (
    <Button
      testID="transfer-new"
      kind={kind}
      title={t('transfer.status.startOver')}
      onPress={flow.startOver}
    />
  );
}

/** Sent, and nobody knows whether it arrived. The form stays closed until that is known. */
export function UnknownView({ review }: { review: TransferReview }) {
  const { t } = useTranslation();
  const { flow } = useTransfers();
  const { isBusy } = useFlowState();
  return (
    <>
      <Outcome
        testID="transfer-unknown"
        title={t('transfer.status.unknown')}
        note={t('transfer.status.unknownNote')}
      />
      <ReviewPaper review={review} />
      <View style={styles.actions}>
        <FlowNotices />
        <Button
          testID="transfer-check"
          title={t('transfer.status.check')}
          loading={isBusy}
          onPress={() => void flow.checkStatus()}
        />
        <AppText variant="caption" tone="textSecondary">
          {t('transfer.status.checkNote')}
        </AppText>
      </View>
    </>
  );
}

const RECEIPT_TEXT = {
  pending: { title: 'transfer.status.pending', note: 'transfer.status.pendingNote' },
  completed: { title: 'transfer.status.completed', note: 'transfer.status.completedNote' },
  failed: { title: 'transfer.status.declined', note: 'transfer.status.declinedNote' },
} as const satisfies Record<TransferReceipt['status'], object>;

/** The bank has it: on its way, arrived, or turned down later. */
export function ReceiptView({ receipt }: { receipt: TransferReceipt }) {
  const { t } = useTranslation();
  const { id, status } = receipt;
  usePending(status === 'pending' ? id : null);
  const words = RECEIPT_TEXT[status];
  return (
    <>
      <Outcome testID={`transfer-${status}`} title={t(words.title)} note={t(words.note)} />
      <ReceiptPaper receipt={receipt} />
      <StartOver />
    </>
  );
}

function Nothing({ outcome, children }: { outcome: ReactNode; children: ReactNode }) {
  return (
    <>
      {outcome}
      <View style={styles.actions}>{children}</View>
    </>
  );
}

/** Refused before any money moved. What was typed is still there. */
export function RefusedView({ reason }: { reason: Refusal }) {
  const { t } = useTranslation();
  const { flow } = useTransfers();
  const outcome = (
    <Outcome
      testID={`transfer-refused-${reason}`}
      title={t('transfer.refusal.title')}
      note={t(REFUSAL_TEXT[reason])}
    />
  );
  return (
    <Nothing outcome={outcome}>
      <Button
        testID="transfer-correct"
        title={t('transfer.refusal.edit')}
        onPress={flow.backToForm}
      />
      <StartOver kind="secondary" />
    </Nothing>
  );
}

export function CancelledView() {
  const { t } = useTranslation();
  const outcome = (
    <Outcome
      testID="transfer-cancelled"
      title={t('transfer.status.cancelled')}
      note={t('transfer.status.cancelledNote')}
    />
  );
  return (
    <Nothing outcome={outcome}>
      <StartOver />
    </Nothing>
  );
}

const styles = StyleSheet.create({
  // In line with the headings of the groups.
  outcome: { gap: spacing.xs, paddingHorizontal: spacing.md },
  actions: { gap: spacing.sm },
});
