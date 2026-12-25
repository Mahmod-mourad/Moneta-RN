import { StyleSheet } from 'react-native';

import { AppText } from './AppText';

/** The heading and the explanation of an empty or a failed screen. */
export function StateText({ title, message }: { title: string; message: string }) {
  return (
    <>
      <AppText variant="title" accessibilityRole="header" style={styles.centred}>
        {title}
      </AppText>
      <AppText tone="textSecondary" style={styles.centred}>
        {message}
      </AppText>
    </>
  );
}

const styles = StyleSheet.create({ centred: { textAlign: 'center' } });
