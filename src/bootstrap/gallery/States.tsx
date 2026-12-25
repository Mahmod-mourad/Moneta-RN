import { StyleSheet, View } from 'react-native';

import { AppText, EmptyView, ErrorView, LoadingView, spacing } from '@/design-system';

import { useWords } from './words';

const nothing = () => undefined;

/** The three states that replace a screen's content, each in a box of its own. */
export function States() {
  const words = useWords();
  return (
    <View style={styles.section}>
      <AppText variant="headline" accessibilityRole="header">
        {words.states}
      </AppText>
      <View style={styles.box}>
        <LoadingView message={words.loading} />
      </View>
      <View style={styles.box}>
        <EmptyView
          title={words.emptyTitle}
          message={words.emptyMessage}
          action={{ title: words.action, onPress: nothing }}
        />
      </View>
      <View style={styles.box}>
        <ErrorView
          title={words.errorTitle}
          message={words.errorMessage}
          retryLabel={words.retry}
          onRetry={nothing}
        />
      </View>
    </View>
  );
}

// A fixed height: a state fills its parent, and scrolls inside it when the text is large.
const styles = StyleSheet.create({
  section: { gap: spacing.lg },
  box: { height: spacing.xxl * 5 },
});
