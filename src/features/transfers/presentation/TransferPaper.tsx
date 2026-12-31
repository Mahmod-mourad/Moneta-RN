import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { formatTime } from '@/core/format-date';
import type { Money } from '@/core/money';
import { AmountLabel, AppText, Group, spacing, ValueRow } from '@/design-system';
import { useLanguage } from '@/i18n/use-language';

import { groupIban } from '../domain/iban';
import type { TransferReview } from '../domain/quote';
import type { TransferReceipt } from '../domain/receipt';
import { useTransferAccounts } from './use-transfer-accounts';
import { apart, inLatin, spelled } from './words';

/** What moves and to whom. The sheet of Face ID does not show this, so the screen has to. */
function Head({ amount, name, iban }: { amount: Money; name: string; iban: string }) {
  const { t } = useTranslation();
  const language = useLanguage();
  return (
    <View testID="transfer-head" style={styles.head}>
      <View accessible style={styles.lines}>
        <AmountLabel kind="total" money={amount} language={language} />
        <AppText variant="headline">{t('transfer.paper.to', { name: apart(name) })}</AppText>
      </View>
      <AppText tone="textSecondary" accessibilityLabel={spelled(groupIban(iban))}>
        {inLatin(groupIban(iban))}
      </AppText>
    </View>
  );
}

interface DetailsProps {
  /** `null` when the bank gave everything back. */
  costs: { readonly fee: Money; readonly debit: Money } | null;
  reference: string;
  before?: ReactNode;
  after: ReactNode;
}

function Details({ costs, reference, before, after }: DetailsProps) {
  const { t } = useTranslation();
  const language = useLanguage();
  return (
    <Group title={t('transfer.paper.details')}>
      {before}
      {costs === null ? null : (
        <>
          <ValueRow
            label={t('transfer.paper.fee')}
            value={<AmountLabel money={costs.fee} language={language} />}
          />
          <ValueRow
            testID="transfer-debit"
            label={t('transfer.paper.debit')}
            value={<AmountLabel money={costs.debit} language={language} />}
          />
        </>
      )}
      {reference === '' ? null : (
        <ValueRow label={t('transfer.paper.reference')} value={reference} />
      )}
      {after}
    </Group>
  );
}

/** The transfer before the bank has it. It stays the same while it is approved and sent. */
export function ReviewPaper({ review }: { review: TransferReview }) {
  const { t } = useTranslation();
  const language = useLanguage();
  const { transfer, quote } = review;
  const { known } = useTransferAccounts();
  const from = known?.accounts.find(({ id }) => id === transfer.fromAccountId);
  const { rate } = quote;
  const one = { from: transfer.amount.currency, rate, to: quote.debit.currency };
  return (
    <>
      <Head amount={quote.amount} name={transfer.recipientName} iban={transfer.iban} />
      <Details
        costs={quote}
        reference={transfer.reference}
        before={
          <>
            {from && <ValueRow label={t('transfer.paper.from')} value={from.name} />}
            {rate === null ? null : (
              <ValueRow
                label={t('transfer.paper.rate')}
                value={inLatin(t('transfer.paper.rateValue', one))}
              />
            )}
          </>
        }
        after={
          <ValueRow
            label={t('transfer.paper.validUntil')}
            value={formatTime(quote.expiresAt, language)}
          />
        }
      />
    </>
  );
}

/** The transfer as the bank has it. */
export function ReceiptPaper({ receipt }: { receipt: TransferReceipt }) {
  const { t } = useTranslation();
  const { amount, recipientName, iban, reference, id } = receipt;
  return (
    <>
      <Head amount={amount} name={recipientName} iban={iban} />
      <Details
        costs={receipt.status === 'failed' ? null : receipt}
        reference={reference}
        after={<ValueRow label={t('transfer.paper.id')} value={id} />}
      />
    </>
  );
}

const styles = StyleSheet.create({
  // In line with the headings of the groups.
  head: { gap: spacing.xs, paddingHorizontal: spacing.md },
  lines: { gap: spacing.xs },
});
