import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TextInputInstance } from 'react-native';

import type { Currency } from '@/core/money';

import { emptyDraft, type TransferDraft } from '../domain/transfer-draft';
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

/** From the top of the form to its end. */
const FIELDS = ['name', 'iban', 'amount', 'reference'] as const;
type TextFieldName = (typeof FIELDS)[number];

export function useTransferForm(accounts: readonly TransferAccount[]) {
  const { t } = useTranslation();
  const { flow } = useTransfers();
  const { issues, isBusy } = useFlowState();
  const { draft, change } = useDraft(accounts);
  const [tries, setTries] = useState(0);
  const inputs = useRef<Partial<Record<TextFieldName, TextInputInstance | null>>>({});
  const goTo = (field: TextFieldName | undefined) => {
    if (field !== undefined) inputs.current[field]?.focus();
  };
  return {
    draft,
    change,
    choose: ({ id, balance }: TransferAccount) => {
      const currency: Currency = balance.currency;
      change({ fromAccountId: id, currency });
    },
    goTo,
    /** What a text field needs to say that it is wrong, and to be found then. */
    propsOf: (field: TextFieldName) => {
      const issue = issues[field];
      const ref = (input: TextInputInstance | null) => {
        inputs.current[field] = input;
      };
      return { ref, error: issue && t(ISSUE_TEXT[issue]), tries };
    },
    isBusy,
    submit: () => {
      setTries((count) => count + 1);
      void flow.review(draft);
      // The check is done by now, the price is not. A field above the screen would be missed.
      const wrong = flow.getState().issues;
      goTo(FIELDS.find((field) => wrong[field] !== undefined));
    },
  };
}

export type FormModel = ReturnType<typeof useTransferForm>;
