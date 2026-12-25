import { router } from 'expo-router';

import { Button } from '@/design-system';

import { useWords } from './words';

/** The way into the gallery, shown in Settings. Development only. */
export function GalleryLink() {
  const words = useWords();
  return (
    <Button
      testID="gallery-link"
      title={words.title}
      kind="secondary"
      onPress={() => {
        router.push('/settings/gallery');
      }}
    />
  );
}
