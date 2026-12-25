import withTextSizeChanges from './with-text-size-changes';

/** The change waits in the config until the native project is made. */
interface WithMods {
  mods: { android: { manifest: (config: object) => Promise<unknown> } };
}

/** Runs the change on a manifest that already handles `changes`, and gives what it handles after. */
async function handledAfter(changes: string) {
  const { mods } = withTextSizeChanges({ name: 'app', slug: 'app' }) as unknown as WithMods;
  const mainActivity = {
    $: { 'android:name': '.MainActivity', 'android:configChanges': changes },
    'intent-filter': [
      {
        action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
        category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }],
      },
    ],
  };
  const modResults = { manifest: { application: [{ activity: [mainActivity] }] } };
  await mods.android.manifest({ modResults, modRequest: {} });
  return mainActivity.$['android:configChanges'];
}

it('keeps the app running when the size of the text changes', async () => {
  expect(await handledAfter('orientation|density')).toBe(
    'orientation|density|fontScale|fontWeightAdjustment',
  );
});
