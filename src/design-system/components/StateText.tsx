import { StyleSheet } from 'react-native';

import { useAnnounce } from '../use-announce';
import { AppText } from './AppText';

/**
 * The heading and the explanation of an empty or a failed screen. They are read aloud, because
 * nobody has the focus on them: after typing it stays in the search field.
 */
export function StateText({ title, message }: { title: string; message: string }) {
  useAnnounce(`${title}. ${message}`);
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
