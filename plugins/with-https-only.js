/**
 * Android 9 and newer refuse plain HTTP by themselves, 7 and 8 do not. Our own client refuses it
 * too, but a library may send something on its own. The manifest of a debug build allows it again,
 * for Metro and the mock bank.
 */
const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

module.exports = (config) =>
  withAndroidManifest(config, (result) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(result.modResults);
    app.$['android:usesCleartextTraffic'] = 'false';
    return result;
  });
