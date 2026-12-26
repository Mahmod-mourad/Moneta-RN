import withHttpsOnly from './with-https-only';

/** The change waits in the config until the native project is made. */
interface WithMods {
  mods: { android: { manifest: (config: object) => Promise<unknown> } };
}

it('tells Android to refuse plain HTTP', async () => {
  const { mods } = withHttpsOnly({ name: 'app', slug: 'app' }) as unknown as WithMods;
  const application = { $: { 'android:name': '.MainApplication' } };
  await mods.android.manifest({
    modResults: { manifest: { application: [application] } },
    modRequest: {},
  });
  expect(application.$).toEqual({
    'android:name': '.MainApplication',
    'android:usesCleartextTraffic': 'false',
  });
});
