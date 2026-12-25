import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { useTheme } from '@/design-system';
import { setDarkSystemButtons } from '@modules/moneta-device';

/** The bars of the phone above and below the app, in the appearance of the app. */
export function SystemBars() {
  const { scheme } = useTheme();
  useEffect(() => {
    void setDarkSystemButtons(scheme === 'light');
  }, [scheme]);
  return <StatusBar style="auto" />;
}
