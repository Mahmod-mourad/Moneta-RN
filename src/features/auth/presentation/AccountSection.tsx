import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, Group, spacing, SwitchRow, useAnnounce } from '@/design-system';

import { useSessionState } from './auth-context';
import { LogOutButton } from './LogOutButton';
import { useAppLockSetting } from './use-app-lock-setting';

const PROBLEMS = {
  notTurnedOn: 'auth.account.lockNotTurnedOn',
  notTurnedOff: 'auth.account.lockNotTurnedOff',
  notSaved: 'auth.account.notSaved',
} as const;

function Person() {
  const state = useSessionState();
  if (state.status !== 'signedIn') return null;
  return (
    <View accessible style={styles.person}>
      <AppText>{state.profile.displayName}</AppText>
      <AppText variant="caption" tone="textSecondary">
        {state.profile.email}
      </AppText>
    </View>
  );
}

function noteKey(setting: ReturnType<typeof useAppLockSetting>) {
  if (setting.needsPasscode) return 'auth.account.lockNeedsPasscode';
  return setting.isUnreadable ? 'auth.account.lockUnknown' : 'auth.account.lockNote';
}

/** Who is signed in, the app lock and the way out. A part of Settings. */
export function AccountSection() {
  const { t } = useTranslation();
  const setting = useAppLockSetting({
    on: t('auth.account.lockOnReason'),
    off: t('auth.account.lockOffReason'),
  });
  const problem = setting.problem === null ? undefined : t(PROBLEMS[setting.problem]);
  useAnnounce(problem, setting.tries);
  return (
    <View style={styles.section}>
      <Group title={t('auth.account.title')} footer={t(noteKey(setting))}>
        <Person />
        <SwitchRow
          testID="app-lock"
          label={t('auth.account.lock')}
          value={setting.isOn && !setting.needsPasscode}
          disabled={setting.needsPasscode}
          onChange={(next) => void setting.change(next)}
        />
      </Group>
      {problem === undefined ? null : (
        <AppText tone="danger" accessibilityRole="alert">
          {problem}
        </AppText>
      )}
      <LogOutButton />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  person: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
});
