/** The words for everything that can happen to a transfer. Written out for the locale check. */
import { useTranslation } from 'react-i18next';

import type { AppFailure } from '@/core/app-error';
import { FAILURE_TEXT } from '@/i18n/failure-text';

import type { Refusal } from '../domain/receipt';
import type { FieldIssue } from '../domain/transfer-rules';
import type { FlowNotice } from '../service/flow-store';
import type { SignerProblem } from '../service/ports';

export const ISSUE_TEXT = {
  accountMissing: 'transfer.issue.accountMissing',
  amountMissing: 'transfer.issue.amountMissing',
  amountInvalid: 'transfer.issue.amountInvalid',
  amountZero: 'transfer.issue.amountZero',
  amountTooLarge: 'transfer.issue.amountTooLarge',
  nameMissing: 'transfer.issue.nameMissing',
  nameInvalid: 'transfer.issue.nameInvalid',
  ibanMissing: 'transfer.issue.ibanMissing',
  ibanInvalid: 'transfer.issue.ibanInvalid',
  referenceInvalid: 'transfer.issue.referenceInvalid',
} as const satisfies Record<FieldIssue, string>;

export const REFUSAL_TEXT = {
  insufficientFunds: 'transfer.refusal.insufficientFunds',
  invalidIban: 'transfer.refusal.invalidIban',
  limitExceeded: 'transfer.refusal.limitExceeded',
  sameAccount: 'transfer.refusal.sameAccount',
  quoteUnusable: 'transfer.refusal.quoteUnusable',
  approvalInvalid: 'transfer.refusal.approvalInvalid',
  other: 'transfer.refusal.other',
} as const satisfies Record<Refusal, string>;

export const SIGNER_TEXT = {
  cancelled: 'transfer.signer.cancelled',
  lockedOut: 'transfer.signer.lockedOut',
  notEnrolled: 'transfer.signer.notEnrolled',
  keyInvalidated: 'transfer.signer.keyInvalidated',
  noHardware: 'transfer.signer.noHardware',
  failed: 'transfer.signer.failed',
} as const satisfies Record<SignerProblem, string>;

const NO_ANSWER_TEXT = {
  timeout: 'transfer.noAnswer.timeout',
  serverUnavailable: 'transfer.noAnswer.server',
  offline: 'transfer.noAnswer.offline',
} as const;

const noAnswerText = (failure: AppFailure) =>
  failure in NO_ANSWER_TEXT
    ? NO_ANSWER_TEXT[failure as keyof typeof NO_ANSWER_TEXT]
    : 'transfer.noAnswer.other';

const PLAIN_NOTICE_TEXT = {
  notSaved: 'transfer.notice.notSaved',
  changedWhileConfirming: 'transfer.notice.changed',
  balanceChanged: 'transfer.notice.balanceChanged',
  quoteExpired: 'transfer.notice.quoteExpired',
  noNewPrice: 'transfer.notice.noNewPrice',
  checkTransactions: 'transfer.notice.checkTransactions',
  statusUnavailable: 'transfer.notice.statusUnavailable',
} as const;

export function useNoticeWords(): (notice: FlowNotice) => string {
  const { t } = useTranslation();
  return (notice) => {
    switch (notice.kind) {
      case 'quoteFailed':
        return t('transfer.notice.quoteFailed', { reason: t(FAILURE_TEXT[notice.failure]) });
      case 'notSent':
        if (notice.failure === 'offline') return t('transfer.notice.offline');
        return t('transfer.notice.notSent', { reason: t(FAILURE_TEXT[notice.failure]) });
      case 'noAnswer':
        return t(noAnswerText(notice.failure));
      case 'notApproved':
        return t(SIGNER_TEXT[notice.problem]);
      default:
        return t(PLAIN_NOTICE_TEXT[notice.kind]);
    }
  };
}

const LEFT_TO_RIGHT = '\u2066';
const AS_IT_IS = '\u2068';
const END = '\u2069';

/** Account numbers and rates run from left to right, also between Arabic words. */
export const inLatin = (text: string): string => `${LEFT_TO_RIGHT}${text}${END}`;

/** A name inside a sentence. Without it the last dot or bracket of a Latin name jumps in Arabic. */
export const apart = (name: string): string => `${AS_IT_IS}${name}${END}`;

/** For a screen reader, which would read "3704" as a number. Nobody can compare that with a paper. */
export const spelled = (groups: string): string =>
  groups
    .split(' ')
    .map((group) => Array.from(group).join(' '))
    .join(', ');
