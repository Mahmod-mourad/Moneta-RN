import { Appearance } from 'react-native';

import type { ApplyAppearance } from '../service/appearance-port';

/**
 * The one place that overrides the scheme. The platform then draws everything with it, our
 * components, the tab bar and the headers, so platform colours work for a forced scheme too.
 */
export const applyNativeAppearance: ApplyAppearance = (appearance) => {
  Appearance.setColorScheme(appearance === 'system' ? 'unspecified' : appearance);
};
