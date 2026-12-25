/**
 * The Android theme that expo generates is the one from before Material 3: a dialog of the system
 * has square corners and green capitals. This gives system dialogs, and everything else Android
 * colours by itself, the look of the rest of the app.
 */
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const {
  AndroidConfig,
  withAndroidColors,
  withAndroidColorsNight,
  withAndroidStyles,
  withDangerousMod,
} = require('expo/config-plugins');

/** The accent of src/design-system/tokens.ts. A test keeps them the same. */
const ACCENT = { light: '#0a58ca', dark: '#6ea8ff' };

/** Material 3 asks for corners of 28dp. The inset keeps the dialog off the sides of the screen. */
const DIALOG_BACKGROUND = `<?xml version="1.0" encoding="utf-8"?>
<inset xmlns:android="http://schemas.android.com/apk/res/android" android:inset="24dp">
  <shape android:shape="rectangle">
    <corners android:radius="28dp" />
    <solid android:color="?attr/colorSurfaceContainerHigh" />
  </shape>
</inset>
`;

const STYLES = [
  {
    $: { name: 'AppDialog', parent: 'ThemeOverlay.Material3.Dialog.Alert' },
    item: [
      { $: { name: 'colorPrimary' }, _: '@color/accent' },
      { $: { name: 'android:windowBackground' }, _: '@drawable/dialog_background' },
      { $: { name: 'buttonBarButtonStyle' }, _: '@style/AppDialogButton' },
    ],
  },
  {
    $: { name: 'AppDialogButton', parent: 'Widget.Material3.Button.TextButton.Dialog' },
    item: [{ $: { name: 'android:textColor' }, _: '@color/accent' }],
  },
];

const setColor = (accent) => (config) => {
  config.modResults = AndroidConfig.Colors.assignColorValue(config.modResults, {
    name: 'accent',
    value: accent,
  });
  return config;
};

const withStyles = (config) =>
  withAndroidStyles(config, (result) => {
    const { resources } = result.modResults;
    const names = STYLES.map((style) => style.$.name);
    const others = (resources.style ?? []).filter((style) => !names.includes(style.$.name));
    const app = others.find((style) => style.$.name === 'AppTheme');
    if (app === undefined) throw new Error('with-android-theme: there is no style AppTheme');
    app.$.parent = 'Theme.Material3.DynamicColors.DayNight.NoActionBar';
    app.item = [
      ...app.item.filter((item) => !['colorAccent', 'alertDialogTheme'].includes(item.$.name)),
      { $: { name: 'colorAccent' }, _: '@color/accent' },
      { $: { name: 'alertDialogTheme' }, _: '@style/AppDialog' },
    ];
    resources.style = [...others, ...STYLES];
    return result;
  });

const withDialogBackground = (config) =>
  withDangerousMod(config, [
    'android',
    (result) => {
      const folder = join(result.modRequest.platformProjectRoot, 'app/src/main/res/drawable');
      mkdirSync(folder, { recursive: true });
      writeFileSync(join(folder, 'dialog_background.xml'), DIALOG_BACKGROUND);
      return result;
    },
  ]);

module.exports = (config) =>
  withDialogBackground(
    withStyles(
      withAndroidColorsNight(
        withAndroidColors(config, setColor(ACCENT.light)),
        setColor(ACCENT.dark),
      ),
    ),
  );
module.exports.ACCENT = ACCENT;
