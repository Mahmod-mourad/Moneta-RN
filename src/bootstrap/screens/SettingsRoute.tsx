import { AccountSection } from '@/features/auth';
import { SettingsScreen } from '@/features/settings';

import { GalleryLink } from '../gallery-route';

export function SettingsRoute() {
  return (
    <SettingsScreen
      footer={
        <>
          <AccountSection />
          <GalleryLink />
        </>
      }
    />
  );
}
