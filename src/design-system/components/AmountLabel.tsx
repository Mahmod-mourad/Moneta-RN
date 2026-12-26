import { StyleSheet, Text } from 'react-native';

import { formatMoneyParts } from '@/core/format-money';
import type { Language } from '@/core/language';
import type { Money } from '@/core/money';

import { type ColorRole, typography } from '../tokens';
import { AppText } from './AppText';

export interface AmountLabelProps {
  money: Money;
  language: Language;
  /**
   * What the amount is: a balance, the total that a screen is about, or money that moved. Of
   * movements nearly all go out, so there the plus and the colour mark what came in.
   */
  kind?: 'balance' | 'total' | 'movement' | 'movementInList';
}

const VARIANT = {
  balance: 'amount',
  total: 'total',
  movement: 'total',
  movementInList: 'rowAmount',
} as const;

function toneOf(money: Money, isMovement: boolean): ColorRole {
  if (isMovement) return money.isNegative || money.isZero ? 'textPrimary' : 'success';
  return money.isNegative ? 'danger' : 'textPrimary';
}

/**
 * An amount, written for the app's language, with the currency smaller than the number. The sign
 * carries the meaning, colour only helps.
 */
export function AmountLabel({ money, language, kind = 'balance' }: AmountLabelProps) {
  const isMovement = kind === 'movement' || kind === 'movementInList';
  const variant = VARIANT[kind];
  const currency = variant === 'total' ? styles.currencyOfTotal : styles.currency;
  return (
    <AppText variant={variant} tone={toneOf(money, isMovement)}>
      {formatMoneyParts(money, language, { withPlus: isMovement }).map((part) =>
        part.isCurrency ? (
          <Text key="currency" style={currency}>
            {part.text}
          </Text>
        ) : (
          part.text
        ),
      )}
    </AppText>
  );
}

const styles = StyleSheet.create({
  currency: typography.amountCurrency,
  currencyOfTotal: typography.title,
});
