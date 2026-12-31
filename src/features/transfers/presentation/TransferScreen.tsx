import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler } from 'react-native';

import { EmptyView, ErrorView, LoadingView, ScreenContainer } from '@/design-system';
import { useFailureWords } from '@/i18n/use-failure-words';

import type { TransferState } from '../domain/transfer-state';
import { CancelledView, ReceiptView, RefusedView, UnknownView } from './ResultView';
import { ReviewView } from './ReviewView';
import { TransferForm } from './TransferForm';
import { useFlowState, useTransfers } from './transfers-context';
import { useTransferAccounts } from './use-transfer-accounts';

const SCREEN = 'screen-transfer';

/** There is nothing to send from yet. */
function NoForm({ model }: { model: ReturnType<typeof useTransferAccounts> }) {
  const { t } = useTranslation();
  const words = useFailureWords();
  const { known, failure, isRefreshing, retry } = model;
  if (known) {
    return (
      <EmptyView title={t('transfer.noAccountsTitle')} message={t('transfer.noAccountsMessage')} />
    );
  }
  // The phone is still being read. That is over in a moment.
  if (known === undefined && failure === null) return null;
  if (isRefreshing) return <LoadingView message={t('transfer.loading')} />;
  return <ErrorView {...words.instead(failure ?? 'unknown')} onRetry={retry} />;
}

function Form({ onCurrency }: { onCurrency: () => void }) {
  const model = useTransferAccounts();
  const { known } = model;
  if (!known || known.accounts.length === 0) {
    return (
      <ScreenContainer testID={SCREEN} scrolls={false}>
        <NoForm model={model} />
      </ScreenContainer>
    );
  }
  return (
    <ScreenContainer testID={SCREEN}>
      <TransferForm model={model} known={known} onCurrency={onCurrency} />
    </ScreenContainer>
  );
}

function Outcome({ transfer }: { transfer: Exclude<TransferState, { status: 'draft' }> }) {
  switch (transfer.status) {
    case 'awaitingAuth':
      return <ReviewView review={transfer.review} />;
    case 'submitting':
      return <ReviewView review={transfer.confirmed.review} />;
    case 'outcomeUnknown':
      return <UnknownView review={transfer.confirmed.review} />;
    case 'pending':
    case 'completed':
      return <ReceiptView receipt={transfer.receipt} />;
    case 'failed':
      if (transfer.failure.kind === 'rejected') {
        return <RefusedView reason={transfer.failure.reason} />;
      }
      return <ReceiptView receipt={transfer.failure.receipt} />;
    case 'cancelled':
      return <CancelledView />;
  }
}

const isReview = (status: TransferState['status']) =>
  status === 'awaitingAuth' || status === 'submitting';

/**
 * The phone may ask for a face or finger only while the review can be read. Another tab does not
 * always draw this one again, so the end of the effect says it, and not a new value.
 */
function useReviewInSight(isReviewInFront: boolean): void {
  const { flow } = useTransfers();
  useEffect(() => {
    if (!isReviewInFront) return undefined;
    flow.setReviewInSight(true);
    return () => {
      flow.setReviewInSight(false);
    };
  }, [flow, isReviewInFront]);
}

/** On Android, Back leads from the review to the form and not out of the tab. */
function useBackToForm(isReviewInFront: boolean): void {
  const { flow } = useTransfers();
  useEffect(() => {
    // The page of currencies can lie over the review, and then Back closes that page.
    if (!isReviewInFront) return undefined;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (flow.getState().transfer.status !== 'awaitingAuth') return false;
      flow.backToForm();
      return true;
    });
    return () => {
      back.remove();
    };
  }, [flow, isReviewInFront]);
}

interface TransferScreenProps {
  /** False while another page or tab is on the screen. */
  isInFront: boolean;
  onCurrency: () => void;
}

/**
 * The whole tab: one transfer, drawn from where it is. No route for each step, so no link and no
 * Back can lead to a step that the transfer is not at.
 */
export function TransferScreen({ isInFront, onCurrency }: TransferScreenProps) {
  const { transfer } = useFlowState();
  const isReviewInFront = isInFront && transfer.status === 'awaitingAuth';
  useReviewInSight(isReviewInFront);
  useBackToForm(isReviewInFront);
  if (transfer.status === 'draft') return <Form onCurrency={onCurrency} />;
  return (
    // A new screen for the result, so that it starts at the top.
    <ScreenContainer key={isReview(transfer.status) ? 'review' : 'result'} testID={SCREEN}>
      <Outcome transfer={transfer} />
    </ScreenContainer>
  );
}
