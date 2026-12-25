import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, EmptyView, ErrorView, LoadingView, spacing } from '@/design-system';

const nothing = () => undefined;

/** The three states that replace a screen's content, each in a box of its own. */
export function States() {
  const { t } = useTranslation();
  return (
    <View style={styles.section}>
      <AppText variant="headline" accessibilityRole="header">
        {t('gallery.states')}
      </AppText>
      <View style={styles.box}>
        <LoadingView message={t('gallery.loading')} />
      </View>
      <View style={styles.box}>
        <EmptyView
          title={t('gallery.emptyTitle')}
          message={t('gallery.emptyMessage')}
          action={{ title: t('gallery.action'), onPress: nothing }}
        />
      </View>
      <View style={styles.box}>
        <ErrorView
          title={t('gallery.errorTitle')}
          message={t('gallery.errorMessage')}
          retryLabel={t('gallery.retry')}
          onRetry={nothing}
        />
      </View>
    </View>
  );
}

// A least height, not a fixed one: large text makes the box grow.
const styles = StyleSheet.create({
  section: { gap: spacing.lg },
  box: { minHeight: spacing.xxl * 5 },
});
