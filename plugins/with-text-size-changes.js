/**
 * Android starts the activity again for every setting of the phone that the app does not say it
 * handles. React Native then builds the whole app a second time: what was typed is lost, and a dark
 * app on a light phone turns light. These are the settings that a person changes while the app is
 * open: text size, display size and bold text.
 */
const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

const HANDLED = ['fontScale', 'density', 'fontWeightAdjustment'];

module.exports = (config) =>
  withAndroidManifest(config, (result) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(result.modResults);
    const already = (activity.$['android:configChanges'] ?? '').split('|').filter(Boolean);
    activity.$['android:configChanges'] = [...new Set([...already, ...HANDLED])].join('|');
    return result;
  });
module.exports.HANDLED = HANDLED;
