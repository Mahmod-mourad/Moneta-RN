import { useRouter } from 'expo-router';

import { AccountSection } from '@/features/auth';
import { ReportsLink } from '@/features/diagnostics';
import { SettingsScreen } from '@/features/settings';

import { GalleryLink } from '../gallery-route';

export function SettingsRoute() {
  const router = useRouter();
  return (
    <SettingsScreen
      footer={
        <>
          <ReportsLink
            onOpen={() => {
              router.navigate('/settings/reports');
            }}
          />
          <AccountSection />
          <GalleryLink />
        </>
      }
    />
  );
}
