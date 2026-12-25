import { ScreenContainer } from '@/design-system';

import { Controls } from './Controls';
import { Samples } from './Samples';
import { States } from './States';

/** Every component of the design system on one screen, for looking at. Development only. */
export function GalleryScreen() {
  return (
    <ScreenContainer testID="moneta-dev-gallery-4c1f">
      <Samples />
      <Controls />
      <States />
    </ScreenContainer>
  );
}
