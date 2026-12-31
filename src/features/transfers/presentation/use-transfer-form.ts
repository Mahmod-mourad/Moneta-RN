import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { Currency } from '@/core/money';

import { emptyDraft, type TransferDraft } from '../domain/transfer-draft';
import type { TransferField } from '../domain/transfer-rules';
import type { TransferState } from '../domain/transfer-state';
import type { TransferAccount } from '../service/ports';
import { useFlowState, useTransfers } from './transfers-context';
import { ISSUE_TEXT } from './words';

/** Until somebody chooses, it is the first account and its currency. */
function withAccount(draft: TransferDraft, accounts: readonly TransferAccount[]): TransferDraft {
  const [first] = accounts;
  if (first === undefined || accounts.some(({ id }) => id === draft.fromAccountId)) return draft;
  return { ...draft, fromAccountId: first.id, currency: first.balance.currency };
}

/** The price can arrive while the page with the currencies is open. What was typed is still there. */
function draftIn(transfer: TransferState): TransferDraft | null {
  if (transfer.status === 'draft') return transfer.draft;
  return transfer.status === 'awaitingAuth' ? transfer.review.draft : null;
}

export function useDraft(accounts: readonly TransferAccount[]) {
  const { flow } = useTransfers();
  const { transfer } = useFlowState();
  const typed = draftIn(transfer);
  const draft = withAccount(typed ?? emptyDraft('', 'EUR'), accounts);
  return {
    draft,
    change: (part: Partial<TransferDraft>) => {
      if (typed !== null) flow.edit({ ...draft, ...part });
    },
  };
}

export function useTransferForm(accounts: readonly TransferAccount[]) {
  const { t } = useTranslation();
  const { flow } = useTransfers();
  const { issues, isBusy } = useFlowState();
  const { draft, change } = useDraft(accounts);
  const [tries, setTries] = useState(0);
  return {
    draft,
    change,
    choose: ({ id, balance }: TransferAccount) => {
      const currency: Currency = balance.currency;
      change({ fromAccountId: id, currency });
    },
    /** What a text field needs to say that it is wrong. */
    errorOf: (field: TransferField) => {
      const issue = issues[field];
      return { error: issue && t(ISSUE_TEXT[issue]), tries };
    },
    isBusy,
    submit: () => {
      setTries((count) => count + 1);
      void flow.review(draft);
    },
  };
}

export type FormModel = ReturnType<typeof useTransferForm>;
