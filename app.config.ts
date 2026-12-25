import type { ExpoConfig } from 'expo/config';

// Native folders are generated from this file (`expo prebuild`) and are not committed.
const config: ExpoConfig = {
  name: 'Moneta RN',
  slug: 'moneta-rn',
  scheme: 'monetarn',
  version: '0.1.0',
  orientation: 'default',
  userInterfaceStyle: 'automatic',
  ios: { bundleIdentifier: 'com.moneta.rn', supportsTablet: true },
  android: { package: 'com.moneta.rn' },
  plugins: [
    'expo-router',
    'expo-status-bar',
    'expo-splash-screen',
    'expo-sqlite',
    // Declares both languages to the system, which then offers them in the app's own settings.
    ['expo-localization', { supportedLocales: ['en', 'ar'] }],
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
};

export default config;
