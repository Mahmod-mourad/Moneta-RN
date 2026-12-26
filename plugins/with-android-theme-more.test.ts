/** Runs the change on the styles that expo generates. */
import withAndroidTheme from './with-android-theme';

interface WithMods {
  mods: { android: { styles: (config: object) => Promise<unknown> } };
}

const run = async (style: object[]) => {
  const { mods } = (withAndroidTheme as (config: object) => unknown)({
    name: 'app',
    slug: 'app',
  }) as WithMods;
  const modResults = { resources: { style } };
  await mods.android.styles({ modResults, modRequest: {} });
  return modResults.resources.style as { $: { name: string; parent: string }; item: unknown[] }[];
};

const appTheme = () => ({
  $: { name: 'AppTheme', parent: 'Theme.AppCompat.DayNight.NoActionBar' },
  item: [{ $: { name: 'colorAccent' }, _: '#000000' }],
});

it('gives dialogs and buttons of the system the look of Material 3', async () => {
  const styles = await run([appTheme()]);
  expect(styles.map(({ $ }) => $.name)).toEqual([
    'AppTheme',
    'AppToolbar',
    'AppDialog',
    'AppDialogButton',
  ]);
  expect(styles[0]?.$.parent).toMatch(/^Theme\.Material3\./);
  expect(JSON.stringify(styles[0]?.item)).toContain('@style/AppDialog');
  expect(JSON.stringify(styles[0]?.item)).not.toContain('#000000');
});

it('makes the buttons of a header as high as the header, so that they line up with its title', async () => {
  const [app, toolbar] = await run([appTheme()]);
  expect(app?.item).toContainEqual({ $: { name: 'toolbarStyle' }, _: '@style/AppToolbar' });
  expect(toolbar?.item).toEqual([{ $: { name: 'maxButtonHeight' }, _: '?attr/actionBarSize' }]);
});

it('leaves nothing of the dark blue of the template, which nobody can read at night', async () => {
  const template = { $: { name: 'colorPrimary' }, _: '@color/colorPrimary' };
  const [app] = await run([{ ...appTheme(), item: [template] }]);
  expect(app?.item).not.toContainEqual(template);
  for (const name of ['colorPrimary', 'colorAccent']) {
    expect(app?.item).toContainEqual({ $: { name }, _: '@color/accent' });
  }
});

it('stops the build when a new version of expo has no such theme any more', async () => {
  await expect(run([{ $: { name: 'Other' }, item: [] }])).rejects.toThrow('AppTheme');
});
