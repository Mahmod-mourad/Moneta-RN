const { resolver } = require('./metro.config');

const isWatched = (file) => !resolver.blockList.some((pattern) => pattern.test(file));

it('does not take what is written during a flow for a change of the app', () => {
  expect(isWatched('/moneta/.expo/e2e/ios/launch/1-home.png')).toBe(false);
  expect(isWatched('/moneta/.expo/devices.json')).toBe(false);
  expect(isWatched('/moneta/src/app/_layout.tsx')).toBe(true);
  expect(isWatched('/moneta/src/locales/en.json')).toBe(true);
});
