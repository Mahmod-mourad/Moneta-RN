import { useEffect, useEffectEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  ScreenContainer,
  spacing,
  StateLayout,
  useAnnounce,
} from '@/design-system';

import { useAuth, useLockState } from './auth-context';
import { LogOutButton } from './LogOutButton';

const PROBLEMS = { failed: 'auth.lock.failed', unavailable: 'auth.lock.unavailable' } as const;

/** Stands in place of the app, so there is nothing below it to read. */
export function LockScreen() {
  const { t } = useTranslation();
  const { lock } = useAuth();
  const { isAsking, problem } = useLockState();
  const words = problem === null ? undefined : t(PROBLEMS[problem]);
  useAnnounce(words);

  const unlock = () => void lock.unlock(t('auth.lock.reason'));
  // The prompt opens by itself once. After that the person taps the button.
  const unlockAtFirst = useEffectEvent(unlock);
  useEffect(() => {
    unlockAtFirst();
  }, []);

  return (
    <ScreenContainer testID="screen-lock" scrolls={false}>
      <StateLayout>
        <View style={styles.words}>
          <AppText variant="title" accessibilityRole="header" style={styles.centred}>
            {t('auth.lock.title')}
          </AppText>
          {words === undefined ? null : (
            <AppText tone="danger" accessibilityRole="alert" style={styles.centred}>
              {words}
            </AppText>
          )}
        </View>
        <Button testID="unlock" title={t('auth.lock.unlock')} loading={isAsking} onPress={unlock} />
        <LogOutButton />
      </StateLayout>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  words: { gap: spacing.sm },
  centred: { textAlign: 'center' },
});
