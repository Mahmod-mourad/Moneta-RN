import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { type Currency, CURRENCIES, Money } from '@/core/money';
import { AmountLabel, AppText, Card, spacing } from '@/design-system';
import { useLanguage } from '@/i18n/use-language';

import { useWords } from './words';

const PLURAL_COUNTS = [0, 1, 2, 3, 11, 100];

const sample = (currency: Currency, index: number) =>
  Money.of(index % 2 === 0 ? 123456n : -5075n, currency);

/** The type scale, a card, amounts and plural forms. */
export function Samples() {
  const { t } = useTranslation();
  const words = useWords();
  const language = useLanguage();
  return (
    <View style={styles.section}>
      <AppText variant="headline" accessibilityRole="header">
        {words.text}
      </AppText>
      <AppText variant="largeTitle">{words.largeTitle}</AppText>
      <AppText variant="headline">{words.headline}</AppText>
      <AppText>{words.body}</AppText>
      <AppText variant="caption" tone="textSecondary">
        {words.caption}
      </AppText>
      <AppText variant="headline" accessibilityRole="header">
        {words.amounts}
      </AppText>
      <Card style={styles.section}>
        <AppText>{words.card}</AppText>
        {CURRENCIES.map((currency, index) => (
          <AmountLabel key={currency} money={sample(currency, index)} language={language} />
        ))}
      </Card>
      <AppText variant="headline" accessibilityRole="header">
        {words.plurals}
      </AppText>
      {PLURAL_COUNTS.map((count) => (
        <AppText key={count}>{t('gallery.items', { count })}</AppText>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.sm } });
