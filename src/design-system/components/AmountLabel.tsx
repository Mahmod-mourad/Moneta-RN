import { StyleSheet, Text } from 'react-native';

import { formatMoneyParts } from '@/core/format-money';
import type { Language } from '@/core/language';
import type { Money } from '@/core/money';

import { typography } from '../tokens';
import { AppText } from './AppText';

/**
 * An amount, written for the app's language, with the currency smaller than the number. The minus
 * sign carries the meaning, colour only helps.
 */
export function AmountLabel({ money, language }: { money: Money; language: Language }) {
  return (
    <AppText variant="amount" tone={money.isNegative ? 'danger' : 'textPrimary'}>
      {formatMoneyParts(money, language).map((part) =>
        part.isCurrency ? (
          <Text key="currency" style={styles.currency}>
            {part.text}
          </Text>
        ) : (
          part.text
        ),
      )}
    </AppText>
  );
}

const styles = StyleSheet.create({ currency: typography.amountCurrency });
