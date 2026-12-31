import type { ExpoConfig } from 'expo/config';

const FACE_ID = 'Moneta uses Face ID to unlock the app and to approve transfers.';

// Native folders are generated from this file (`expo prebuild`) and are not committed.
/** A demo has its own name and id, so it can stand beside the real one on a phone. */
const isDemo = process.env.EXPO_PUBLIC_DEMO === '1';
const appId = isDemo ? 'com.moneta.rn.demo' : 'com.moneta.rn';

const config: ExpoConfig = {
  name: isDemo ? 'Moneta Demo' : 'Moneta RN',
  slug: 'moneta-rn',
  scheme: 'monetarn',
  version: '0.1.0',
  orientation: 'default',
  userInterfaceStyle: 'automatic',
  ios: { bundleIdentifier: appId, supportsTablet: true },
  android: {
    package: appId,
    // Everything comes from the server again, and a copy in a backup would be one more to protect.
    allowBackup: false,
  },
  // The system shows this text, so it follows the language of the phone and not the one in the app.
  locales: { en: './src/locales/system/en.json', ar: './src/locales/system/ar.json' },
  plugins: [
    'expo-router',
    'expo-status-bar',
    'expo-splash-screen',
    './plugins/with-android-theme',
    './plugins/with-text-size-changes',
    './plugins/with-https-only',
    'expo-sqlite',
    ['expo-secure-store', { faceIDPermission: FACE_ID }],
    ['expo-local-authentication', { faceIDPermission: FACE_ID }],
    // Declares both languages to the system, which then offers them in the app's own settings.
    ['expo-localization', { supportedLocales: ['en', 'ar'] }],
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
};

export default config;
