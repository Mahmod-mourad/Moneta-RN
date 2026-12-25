import { reloadAppAsync } from 'expo';
import { I18nManager } from 'react-native';

import type { DirectionPort } from '../service/direction-ports';

/** `reloadAppAsync` works in release builds too, unlike the reload of the developer menu. */
export const restartApp = (): Promise<void> => reloadAppAsync('Layout direction changed');

export function createNativeDirection(restart: DirectionPort['restart']): DirectionPort {
  return {
    isRtl: () => I18nManager.getConstants().isRTL,
    setRtl: (rtl) => {
      // Both are needed: allowing alone follows the phone, forcing alone cannot force left to right.
      I18nManager.allowRTL(rtl);
      I18nManager.forceRTL(rtl);
    },
    restart,
  };
}
