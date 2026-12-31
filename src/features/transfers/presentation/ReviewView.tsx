import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, StyleSheet, View } from 'react-native';

import { formatMoney } from '@/core/format-money';
import { Button, Notice, spacing } from '@/design-system';
import { FAILURE_TEXT } from '@/i18n/failure-text';
import { useLanguage } from '@/i18n/use-language';

import { groupIban } from '../domain/iban';
import type { TransferReview } from '../domain/quote';
import { FlowNotices } from './FlowNotices';
import { SetUpApproval } from './SetUpApproval';
import { ReviewPaper } from './TransferPaper';
import { useFlowState, useTransfers } from './transfers-context';
import { inLatin, SIGNER_TEXT } from './words';

/** What the sheet of the phone says. */
function usePrompt() {
  const { t } = useTranslation();
  const language = useLanguage();
  return ({ quote, transfer }: TransferReview) => ({
    title: t('transfer.sheet.title'),
    detail: t('transfer.sheet.detail', {
      amount: formatMoney(quote.amount, language),
      name: transfer.recipientName,
      iban: inLatin(groupIban(transfer.iban)),
    }),
    cancel: t('transfer.sheet.cancel'),
  });
}

function Confirm() {
  const { t } = useTranslation();
  const { flow } = useTransfers();
  const { isBusy } = useFlowState();
  const prompt = usePrompt();
  return (
    <Button
      testID="transfer-confirm"
      title={t('transfer.review.confirm')}
      loading={isBusy}
      onPress={() => void flow.confirm(prompt)}
    />
  );
}

/** "Confirm", or what has to be done before this phone can approve anything. */
function Approve() {
  const { t } = useTranslation();
  const { flow } = useTransfers();
  const { readiness } = useFlowState();
  const again = { title: t('failure.retry'), onPress: () => void flow.prepare() };
  if (readiness === null) return <Confirm />;
  switch (readiness.status) {
    case 'needsPassword':
      return <SetUpApproval readiness={readiness} />;
    case 'unavailable':
      return (
        <Notice
          testID="transfer-unavailable"
          message={t(SIGNER_TEXT[readiness.problem])}
          action={again}
        />
      );
    case 'failed':
      return <Notice message={t(FAILURE_TEXT[readiness.failure])} action={again} />;
    case 'ready':
      return (
        <>
          {readiness.isForDevelopment ? (
            <Notice testID="development-key" message={t('transfer.review.developmentKey')} />
          ) : null}
          <Confirm />
        </>
      );
  }
}

/** On Android, Back leads to the form and not out of the tab. */
function useBackToForm(): void {
  const { flow } = useTransfers();
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (flow.getState().transfer.status !== 'awaitingAuth') return false;
      flow.backToForm();
      return true;
    });
    return () => {
      back.remove();
    };
  }, [flow]);
}

/** The last look before money moves. It stays while the transfer is approved and sent. */
export function ReviewView({ review }: { review: TransferReview }) {
  const { t } = useTranslation();
  const { flow } = useTransfers();
  const { isBusy } = useFlowState();
  useBackToForm();
  useEffect(() => {
    void flow.prepare();
  }, [flow]);
  return (
    <>
      <FlowNotices />
      <ReviewPaper review={review} />
      <View style={styles.actions}>
        <Approve />
        <Button
          testID="transfer-edit"
          kind="secondary"
          title={t('transfer.review.edit')}
          disabled={isBusy}
          onPress={flow.backToForm}
        />
        <Button
          testID="transfer-cancel"
          kind="secondary"
          title={t('transfer.review.cancel')}
          disabled={isBusy}
          onPress={flow.cancel}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm },
});
