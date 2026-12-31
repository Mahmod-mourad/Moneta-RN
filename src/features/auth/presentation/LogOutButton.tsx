import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { AppText, Button, useAnnounce } from '@/design-system';

import { useAuth } from './auth-context';

/** Asks first, in the platform's own dialog. */
export function LogOutButton() {
  const { t } = useTranslation();
  const { session, hasOpenTransfer } = useAuth();
  const [failures, setFailures] = useState(0);
  const problem = failures > 0 ? t('auth.logOut.failed') : undefined;
  useAnnounce(problem, failures);

  const logOut = async () => {
    if ((await session.logOut()) === 'failed') setFailures((count) => count + 1);
  };
  const ask = () => {
    Alert.alert(
      t('auth.logOut.question'),
      t(hasOpenTransfer() ? 'auth.logOut.noteOpenTransfer' : 'auth.logOut.note'),
      [
        { text: t('auth.logOut.cancel'), style: 'cancel' },
        { text: t('auth.logOut.action'), style: 'destructive', onPress: () => void logOut() },
      ],
      // Or the Back button of Android does nothing.
      { cancelable: true },
    );
  };

  return (
    <>
      {problem === undefined ? null : (
        <AppText tone="danger" accessibilityRole="alert">
          {problem}
        </AppText>
      )}
      <Button testID="log-out" kind="secondary" title={t('auth.logOut.action')} onPress={ask} />
    </>
  );
}
