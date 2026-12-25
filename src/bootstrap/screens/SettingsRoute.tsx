import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button } from '@/design-system';
import { SettingsScreen } from '@/features/settings';

import { useLanguageState } from '../language-context';

/** Only a development build has this way into the gallery. */
function GalleryLink() {
  const { t } = useTranslation();
  return (
    <Button
      testID="gallery-link"
      title={t('settings.openGallery')}
      kind="secondary"
      onPress={() => {
        router.push('/settings/gallery');
      }}
    />
  );
}

export function SettingsRoute() {
  const { restartNeeded } = useLanguageState();
  return <SettingsScreen restartNeeded={restartNeeded} footer={__DEV__ ? <GalleryLink /> : null} />;
}
