import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { queryFailure } from '@/api/query-failure';
import { usePull } from '@/api/use-pull';
import { EmptyView, ErrorView, LoadingView, Notice, ScreenContainer } from '@/design-system';
import { useFailureWords } from '@/i18n/use-failure-words';

import { isTransferId } from '../domain/transfer-link';
import { ReceiptOutcome } from './Outcome';
import { ReceiptPaper } from './TransferPaper';
import { useTransfers } from './transfers-context';
import { transfersKeys } from './transfers-keys';
import { pauseAfter } from './use-pending';

function useSentTransfer(id: string) {
  const { read } = useTransfers();
  const { data, error, refetch } = useQuery({
    queryKey: transfersKeys.sent(id),
    queryFn: ({ signal }) => read(id, signal),
    enabled: isTransferId(id),
    refetchInterval: ({ state }) =>
      state.data?.status === 'pending' &&
      pauseAfter(state.dataUpdateCount + state.errorUpdateCount),
    gcTime: 0,
  });
  const failure = queryFailure(error);
  return {
    receipt: data,
    failure,
    // A link can come from anybody. What is not this person's looks like what does not exist.
    isMissing: !isTransferId(id) || failure === 'notFound' || failure === 'rejected',
    again: refetch,
  };
}

/** In place of the transfer: it is on its way here, is nobody's, or the bank did not answer. */
function NoTransfer({ failure, isMissing, again }: ReturnType<typeof useSentTransfer>) {
  const { t } = useTranslation();
  const words = useFailureWords();
  if (isMissing) {
    return (
      <EmptyView title={t('transfer.sent.missing')} message={t('transfer.sent.missingNote')} />
    );
  }
  if (failure === null) return <LoadingView message={t('transfer.sent.loading')} />;
  return <ErrorView {...words.instead(failure)} onRetry={() => void again()} />;
}

/**
 * One transfer that was sent earlier, opened by the link in a push. The push says only which one.
 * Everything on the screen comes from the bank, asked with the session of this person.
 */
export function SentTransferScreen({ id }: { id: string }) {
  const { t } = useTranslation();
  const sent = useSentTransfer(id);
  const { receipt, failure, again } = sent;
  const pull = usePull(again);
  if (!receipt || sent.isMissing) {
    return (
      <ScreenContainer testID="screen-sent-transfer" scrolls={false}>
        <NoTransfer {...sent} />
      </ScreenContainer>
    );
  }
  return (
    <ScreenContainer testID="screen-sent-transfer" refresh={pull}>
      {failure === null ? null : <Notice message={t('transfer.notice.statusUnavailable')} />}
      <ReceiptOutcome status={receipt.status} />
      <ReceiptPaper receipt={receipt} />
    </ScreenContainer>
  );
}
