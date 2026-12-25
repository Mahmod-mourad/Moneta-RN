import { createPlatformPorts } from './platform-ports';

it('keeps what was saved for as long as the app runs', () => {
  const { storage } = createPlatformPorts();
  storage.set('key', 'value');
  expect(storage.get('key')).toBe('value');
  expect(createPlatformPorts().storage.get('key')).toBeNull();
});

it('does not restart the app while nothing is kept between launches', () => {
  expect(createPlatformPorts().direction.restart).toBeNull();
});

it('gives the preferred locale of the phone', () => {
  const [first] = createPlatformPorts().phoneLanguages();
  expect(first).toBe(Intl.DateTimeFormat().resolvedOptions().locale);
});
