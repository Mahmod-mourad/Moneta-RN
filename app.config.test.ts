/** Settings of the native projects that fail in silence when they go missing. */
import config from './app.config';

it('keeps the data of the app out of backups on Android', () => {
  expect(config.android?.allowBackup).toBe(false);
});

it('uses the plugins of this project', () => {
  expect(config.plugins).toEqual(
    expect.arrayContaining([
      './plugins/with-android-theme',
      './plugins/with-text-size-changes',
      './plugins/with-https-only',
    ]),
  );
});

it('says why it wants Face ID', () => {
  expect(config.plugins).toContainEqual([
    'expo-local-authentication',
    { faceIDPermission: expect.stringContaining('Moneta') as string },
  ]);
});
