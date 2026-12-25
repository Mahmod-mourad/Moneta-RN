import { Stack } from 'expo-router';

import { ScreenContainer } from '@/design-system';

import { Controls } from './Controls';
import { Samples } from './Samples';
import { States } from './States';
import { useWords } from './words';

/** Every component of the design system on one screen, for looking at. Development only. */
export function GalleryScreen() {
  const words = useWords();
  return (
    <>
      <Stack.Screen options={{ title: words.title, headerLargeTitleEnabled: false }} />
      <ScreenContainer testID="moneta-dev-gallery-4c1f">
        <Samples />
        <Controls />
        <States />
      </ScreenContainer>
    </>
  );
}
