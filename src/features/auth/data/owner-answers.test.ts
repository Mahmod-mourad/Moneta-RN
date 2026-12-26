/** Every answer that the prompt of the phone can give. */
import type { LocalAuthenticationResult } from 'expo-local-authentication';

import type { OwnerAnswer } from '../domain/app-lock';
import { createDeviceOwnerGuard } from './device-owner-guard';

type Failed = Extract<LocalAuthenticationResult, { success: false }>['error'];

it.each<[Failed, OwnerAnswer]>([
  ['user_cancel', 'cancelled'],
  ['system_cancel', 'cancelled'],
  ['app_cancel', 'cancelled'],
  ['authentication_failed', 'failed'],
  ['lockout', 'failed'],
  ['user_fallback', 'failed'],
  ['timeout', 'failed'],
  ['not_available', 'unavailable'],
  ['not_enrolled', 'unavailable'],
  ['unable_to_process', 'unavailable'],
  ['unknown', 'unavailable'],
])('%s counts as %s', async (error, answer) => {
  const device = {
    hasScreenLock: () => true,
    isEnrolled: () => Promise.resolve(true),
    hasFace: () => Promise.resolve(true),
    hasFingerprint: () => Promise.resolve(false),
    authenticate: () => Promise.resolve({ success: false, error } as const),
  };
  const guard = createDeviceOwnerGuard(device, () => 'Cancel');
  expect(await guard.ask('Unlock')).toBe(answer);
});
