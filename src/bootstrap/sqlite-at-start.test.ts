/** The real package, with our patch. It used to look here at every start, and iOS took long to answer. */
import { requireNativeModule } from 'expo';
import { bundledExtensions } from 'expo-sqlite';

jest.mock('expo', () => {
  const look = jest.fn(() => ({}));
  const native = {
    look,
    get bundledExtensions() {
      return look();
    },
  };
  return { ...jest.requireActual<object>('expo'), requireNativeModule: () => native };
});

it('looks for extensions of SQLite when somebody asks for one, and not at the start', () => {
  const { look } = requireNativeModule<{ look: jest.Mock }>('ExpoSQLite');
  expect(look).not.toHaveBeenCalled();
  expect(bundledExtensions['sqlite-vec']).toBeUndefined();
  expect(look).toHaveBeenCalledTimes(1);
});
