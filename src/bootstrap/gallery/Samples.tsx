import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { Language } from '@/core/language';
import { type Currency, CURRENCIES, Money } from '@/core/money';
import { AmountLabel, AppText, Card, spacing } from '@/design-system';

const PLURAL_COUNTS = [0, 1, 2, 3, 11, 100];

const sample = (currency: Currency, index: number) =>
  Money.of(index % 2 === 0 ? 123456n : -5075n, currency);

/** The type scale, a card, amounts and plural forms. */
export function Samples() {
  const { t, i18n } = useTranslation();
  const language = i18n.language as Language;
  return (
    <View style={styles.section}>
      <AppText variant="headline" accessibilityRole="header">
        {t('gallery.text')}
      </AppText>
      <AppText variant="largeTitle">{t('gallery.largeTitle')}</AppText>
      <AppText variant="headline">{t('gallery.headline')}</AppText>
      <AppText>{t('gallery.body')}</AppText>
      <AppText variant="caption" tone="textSecondary">
        {t('gallery.caption')}
      </AppText>
      <AppText variant="headline" accessibilityRole="header">
        {t('gallery.amounts')}
      </AppText>
      <Card style={styles.section}>
        <AppText>{t('gallery.card')}</AppText>
        {CURRENCIES.map((currency, index) => (
          <AmountLabel key={currency} money={sample(currency, index)} language={language} />
        ))}
      </Card>
      <AppText variant="headline" accessibilityRole="header">
        {t('gallery.plurals')}
      </AppText>
      {PLURAL_COUNTS.map((count) => (
        <AppText key={count}>{t('gallery.items', { count })}</AppText>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.sm } });
