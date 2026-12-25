import type { Direction } from '../domain/preferences';

/** The layout direction of the platform. A change shows only after the app restarts. */
export interface DirectionPort {
  /** The direction the app is laid out in now. */
  isRtl(): boolean;
  setRtl(rtl: boolean): void;
  /** Loads the app again. Null when this build cannot do it. */
  restart: (() => Promise<void>) | null;
}

/** Remembers, across a restart, which direction the app restarted for. */
export interface RestartMarker {
  load(): Direction | null;
  save(direction: Direction | null): void;
}
