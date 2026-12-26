import { StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import { radius, spacing } from '../tokens';
import { useAnnounce } from '../use-announce';
import { AppText } from './AppText';
import { Button } from './Button';

export interface NoticeProps {
  message: string;
  action?: { title: string; onPress: () => void };
  testID?: string;
}

/**
 * Something to know about the content under it, such as that it is old. The content stays: this
 * is not for a screen that has nothing to show.
 */
export function Notice({ message, action, testID }: NoticeProps) {
  const { colors } = useTheme();
  useAnnounce(message);
  return (
    <View testID={testID} style={[styles.notice, { backgroundColor: colors.surface }]}>
      <AppText variant="caption" tone="textSecondary">
        {message}
      </AppText>
      {action === undefined ? null : (
        <Button kind="secondary" title={action.title} onPress={action.onPress} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
});
