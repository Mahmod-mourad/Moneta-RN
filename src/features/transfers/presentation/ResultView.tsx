import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, spacing } from '@/design-system';

import type { TransferReview } from '../domain/quote';
import type { Refusal, TransferReceipt } from '../domain/receipt';
import { FlowNotices } from './FlowNotices';
import { Outcome, ReceiptOutcome } from './Outcome';
import { ReceiptPaper, ReviewPaper } from './TransferPaper';
import { useFlowState, useTransfers } from './transfers-context';
import { usePending } from './use-pending';
import { REFUSAL_TEXT } from './words';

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

/** The bank has it: on its way, arrived, or turned down later. */
export function ReceiptView({ receipt }: { receipt: TransferReceipt }) {
  const { id, status } = receipt;
  usePending(status === 'pending' ? id : null);
  return (
    <>
      <ReceiptOutcome status={status} />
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
  actions: { gap: spacing.sm },
});
