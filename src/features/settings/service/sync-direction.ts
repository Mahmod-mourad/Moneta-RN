import type { Language } from '@/core/language';

import { type Direction, directionOf } from '../domain/preferences';
import type { DirectionPort, RestartMarker } from './direction-ports';

/**
 * `restart-by-hand`: the layout still has the other direction, and only closing the app and
 * opening it again will change that.
 */
export type DirectionOutcome = 'in-sync' | 'restarting' | 'restart-by-hand';

/** False when the marker could not be read or written. Then no restart is safe. */
function claimRestart(marker: RestartMarker, direction: Direction): boolean {
  try {
    if (marker.load() === direction) return false;
    marker.save(direction);
    return true;
  } catch {
    return false;
  }
}

function forgetRestart(marker: RestartMarker): void {
  try {
    marker.save(null);
  } catch {
    // Only the guard is affected: the next change of direction may then ask for a restart by hand.
  }
}

/**
 * Brings the platform to the direction of the language. It restarts the app at most once for one
 * direction, so a platform that does not apply it can never cause a loop of restarts.
 */
export function syncDirection(
  ports: { native: DirectionPort; marker: RestartMarker },
  language: Language,
  onRestartFailed: () => void,
): DirectionOutcome {
  const { native, marker } = ports;
  const wanted = directionOf(language);
  const rtl = wanted === 'rtl';
  // Also when nothing changes: the next launch has to start the same way.
  native.setRtl(rtl);
  if (native.isRtl() === rtl) {
    forgetRestart(marker);
    return 'in-sync';
  }
  if (native.restart === null || !claimRestart(marker, wanted)) return 'restart-by-hand';
  native.restart().catch(onRestartFailed);
  return 'restarting';
}
