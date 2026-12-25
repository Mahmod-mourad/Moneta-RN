import type { Appearance } from '../domain/preferences';

/** Shows the app in an appearance. `system` gives the choice back to the phone. */
export type ApplyAppearance = (appearance: Appearance) => void;
