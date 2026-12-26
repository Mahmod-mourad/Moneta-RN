/** Every call must say where the value may be read, or it lands in a backup. */
import * as SecureStore from 'expo-secure-store';

import { secrets } from './secrets';

jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK: 0,
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
  getItemAsync: jest.fn(() => Promise.resolve(null)),
  setItemAsync: jest.fn(() => Promise.resolve()),
  deleteItemAsync: jest.fn(() => Promise.resolve()),
  getItem: jest.fn(() => null),
  setItem: jest.fn(),
}));

const HERE = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

it('keeps every secret on this phone, whichever call is used', async () => {
  await secrets.get('key');
  await secrets.set('key', 'value');
  await secrets.remove('key');
  secrets.getSync('key');
  secrets.setSync('key', 'value');
  expect(SecureStore.getItemAsync).toHaveBeenCalledWith('key', HERE);
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith('key', 'value', HERE);
  expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('key', HERE);
  expect(SecureStore.getItem).toHaveBeenCalledWith('key', HERE);
  expect(SecureStore.setItem).toHaveBeenCalledWith('key', 'value', HERE);
});
