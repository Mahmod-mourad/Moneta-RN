import { SettingsScreen } from '@/features/settings';

import { useLanguageState } from '../language-context';

export function SettingsRoute() {
  const { restartNeeded } = useLanguageState();
  return <SettingsScreen restartNeeded={restartNeeded} />;
}
