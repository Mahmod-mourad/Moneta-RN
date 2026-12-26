import { useTranslation } from 'react-i18next';

import { formatMoney } from '@/core/format-money';
import { useLanguage } from '@/i18n/use-language';

import type { Transaction } from '../domain/transaction';

/**
 * A transaction in one sentence, for a screen reader. It has a word for money that was paid or
 * received, because a sign before an amount is easily not heard.
 */
export function useSpokenTransaction() {
  const { t } = useTranslation();
  const language = useLanguage();
  return (
    { merchant, description, amount }: Transaction,
    details: readonly string[] = [],
  ): string => {
    const size = formatMoney(amount.isNegative ? amount.negate() : amount, language);
    const word = amount.isNegative ? 'transactions.spoken.paid' : 'transactions.spoken.received';
    const moved = amount.isZero ? size : t(word, { amount: size });
    return [merchant || description, moved, ...details].join(t('transactions.spoken.comma'));
  };
}
