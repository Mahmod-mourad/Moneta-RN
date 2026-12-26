import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { AppFailure } from '@/core/app-error';
import { ErrorView, LoadingView, ScreenContainer } from '@/design-system';

import { useAuth } from './auth-context';
import { LogOutButton } from './LogOutButton';
import { SIGN_IN_FAILURE_TEXT } from './messages';

/** While the saved session is checked at launch. */
export function RestoreScreen() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const [failure, setFailure] = useState<AppFailure | null>(null);

  useEffect(() => {
    void session.restore().then(setFailure);
  }, [session]);
  const tryAgain = () => {
    setFailure(null);
    void session.restore().then(setFailure);
  };

  return (
    <ScreenContainer
      testID="screen-restore"
      scrolls={false}
      edges={failure === null ? ['left', 'right'] : ['bottom', 'left', 'right']}
    >
      {failure === null ? (
        <LoadingView message={t('auth.restore.loading')} />
      ) : (
        <>
          <ErrorView
            title={t('auth.restore.failed')}
            message={t(SIGN_IN_FAILURE_TEXT[failure])}
            retryLabel={t('auth.restore.retry')}
            onRetry={tryAgain}
          />
          {/* Trying again may never work, for example when the server refuses this person. */}
          <LogOutButton />
        </>
      )}
    </ScreenContainer>
  );
}
