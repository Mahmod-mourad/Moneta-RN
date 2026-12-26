import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText, Button, spacing, useAnnounce, useTheme } from '@/design-system';

import type { TransactionsViewModel } from './use-transactions-view-model';

/** Below the last row, while the bank has older ones. */
export function OlderRows({ older }: Pick<TransactionsViewModel, 'older'>) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const problem = older.hasFailed ? t('transactions.olderFailed') : undefined;
  useAnnounce(problem);
  if (!older.canLoad) return null;
  if (older.isLoading) return <ActivityIndicator color={colors.accent} />;
  return (
    <View style={styles.older}>
      {problem === undefined ? null : (
        <AppText variant="caption" tone="danger" style={styles.words}>
          {problem}
        </AppText>
      )}
      <Button
        kind="secondary"
        title={t(older.hasFailed ? 'failure.retry' : 'transactions.older')}
        onPress={older.load}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  older: { gap: spacing.xs },
  words: { textAlign: 'center' },
});
