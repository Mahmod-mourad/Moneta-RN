import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { type Currency, Money } from '@/core/money';
import { AppText, spacing, TextField } from '@/design-system';

import { readSize } from '../domain/amount-input';
import { useFilter } from './filter-context';

interface SizeFieldProps {
  label: string;
  size: bigint | null;
  currency: Currency;
  onChange: (size: bigint | null) => void;
  testID: string;
}

function SizeField({ label, size, currency, onChange, testID }: SizeFieldProps) {
  const { t } = useTranslation();
  const [text, setText] = useState(size === null ? '' : Money.of(size, currency).toDecimalString());
  const isInvalid = readSize(text, currency) === 'invalid';
  const type = (next: string) => {
    setText(next);
    const read = readSize(next, currency);
    // Half an amount is no rule. The field says what is wrong with it.
    onChange(read === 'invalid' ? null : read);
  };
  return (
    <TextField
      testID={testID}
      label={label}
      value={text}
      onChangeText={type}
      keyboardType="decimal-pad"
      error={isInvalid ? t('transactions.filter.amountProblem') : undefined}
    />
  );
}

/** The smallest and the largest amount to show, in the currency of the chosen account. */
export function AmountRange({ currency }: { currency: Currency }) {
  const { t } = useTranslation();
  const { filter, change } = useFilter();
  return (
    <View style={styles.range}>
      <AppText variant="headline" accessibilityRole="header">
        {t('transactions.filter.amount')}
      </AppText>
      <SizeField
        testID="minimum"
        label={t('transactions.filter.minimum')}
        size={filter.minimum}
        currency={currency}
        onChange={(minimum) => {
          change({ minimum });
        }}
      />
      <SizeField
        testID="maximum"
        label={t('transactions.filter.maximum')}
        size={filter.maximum}
        currency={currency}
        onChange={(maximum) => {
          change({ maximum });
        }}
      />
      <AppText variant="caption" tone="textSecondary">
        {t('transactions.filter.amountNote', { currency })}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  range: { gap: spacing.sm, paddingHorizontal: spacing.md },
});
