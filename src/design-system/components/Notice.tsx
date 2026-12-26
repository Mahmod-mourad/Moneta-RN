import { StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import { radius, spacing } from '../tokens';
import { useAnnounce } from '../use-announce';
import { AppText } from './AppText';
import { Button } from './Button';

export interface NoticeProps {
  message: string;
  action?: {
    title: string;
    onPress: () => void;
    /** It was pressed, and what it does is not done yet. */
    loading?: boolean;
  };
  testID?: string;
}

/**
 * Something to know about the content under it, such as that it is old, or that it is not all.
 */
export function Notice({ message, action, testID }: NoticeProps) {
  const { colors } = useTheme();
  // Silent while it is tried again, so that the same words are heard once more when that fails.
  useAnnounce(action?.loading === true ? undefined : message);
  return (
    <View testID={testID} style={[styles.notice, { backgroundColor: colors.surface }]}>
      <AppText variant="caption" tone="textSecondary">
        {message}
      </AppText>
      {action === undefined ? null : (
        <View style={styles.action}>
          <Button kind="secondary" {...action} />
        </View>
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
  // The words of the button start where the message starts, so its own padding hangs out.
  action: { alignItems: 'flex-start', marginStart: -spacing.md },
});
