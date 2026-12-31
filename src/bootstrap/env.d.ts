declare namespace NodeJS {
  interface ProcessEnv {
    /** Where the bank is. Expo puts the value into the bundle, so it must not be a secret. */
    readonly EXPO_PUBLIC_BANK_URL?: string;
    /** `1` builds the demo, with a bank inside the app. */
    readonly EXPO_PUBLIC_DEMO?: string;
  }
}
