import { useTranslation } from 'react-i18next';

import type { AppFailure } from '@/core/app-error';

import { FAILURE_TEXT } from './failure-text';
import { useWhen } from './use-when';

/** What a screen says after something could not be loaded. */
export function useFailureWords() {
  const { t } = useTranslation();
  const when = useWhen();
  return {
    /** In place of the content, when there is none. */
    instead: (failure: AppFailure, title = t('failure.title')) => ({
      title,
      message: t(FAILURE_TEXT[failure]),
      retryLabel: t('failure.retry'),
    }),
    /** Above the content that was saved before. */
    above: (failure: AppFailure, updatedAt: Date) =>
      t('failure.old', { reason: t(FAILURE_TEXT[failure]), when: when(updatedAt) }),
  };
}
