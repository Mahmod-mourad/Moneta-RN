import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { AppText, Group, PressableRow } from '@/design-system';

import { useSavedReports } from './reports-context';

/** The way to the reports, in Settings. */
export function ReportsLink({ onOpen }: { onOpen: () => void }) {
  const { t } = useTranslation();
  const count = useSavedReports().length;
  const spoken = `${t('diagnostics.title')}, ${String(count)}`;
  return (
    <Group title={t('diagnostics.group')}>
      <PressableRow
        testID="open-reports"
        accessibilityRole="button"
        accessibilityLabel={spoken}
        onPress={onOpen}
      >
        <AppText style={styles.label}>{t('diagnostics.title')}</AppText>
        <AppText tone="textSecondary">{String(count)}</AppText>
      </PressableRow>
    </Group>
  );
}

const styles = StyleSheet.create({ label: { flex: 1 } });
