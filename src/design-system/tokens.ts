/** The only place for raw colors and sizes. Components use roles, never the palette. */
import { Color } from 'expo-router';
import { type ColorValue, Platform } from 'react-native';

/** Raw values, taken from the iOS app so that both apps look like one product. */
const palette = {
  white: '#ffffff',
  black: '#0b0d12',
  gray50: '#f7f8fa',
  gray100: '#f3f4f6',
  gray300: '#d0d5dd',
  gray400: '#9ca3af',
  gray600: '#4b5563',
  gray700: '#344054',
  gray900: '#111827',
  ink: '#161a22',
  blue700: '#0a58ca',
  blue300: '#6ea8ff',
  red700: '#b42318',
  red300: '#fda29b',
  green700: '#067647',
  green300: '#75e0a7',
} as const;

export type ColorRole =
  | 'background'
  | 'surface'
  | 'border'
  | 'textPrimary'
  | 'textSecondary'
  | 'accent'
  | 'onAccent'
  | 'danger'
  | 'success';

export type ColorScheme = 'light' | 'dark';

export const colors: Record<ColorScheme, Record<ColorRole, string>> = {
  light: {
    background: palette.gray50,
    surface: palette.white,
    border: palette.gray300,
    textPrimary: palette.gray900,
    textSecondary: palette.gray600,
    accent: palette.blue700,
    onAccent: palette.white,
    danger: palette.red700,
    success: palette.green700,
  },
  dark: {
    background: palette.black,
    surface: palette.ink,
    border: palette.gray700,
    textPrimary: palette.gray100,
    textSecondary: palette.gray400,
    accent: palette.blue300,
    onAccent: palette.black,
    danger: palette.red300,
    success: palette.green300,
  },
};

export type ThemeColors = Record<ColorRole, ColorValue>;

const orElse = (value: ColorValue | null | undefined, fallback: string): ColorValue =>
  value ?? fallback;

function platformColors(os: string, base: Record<ColorRole, string>): ThemeColors {
  if (os === 'ios') {
    return {
      ...base,
      background: orElse(Color.ios.systemGroupedBackground, base.background),
      surface: orElse(Color.ios.secondarySystemGroupedBackground, base.surface),
      textPrimary: orElse(Color.ios.label, base.textPrimary),
      border: orElse(Color.ios.separator, base.border),
    };
  }
  if (os === 'android') {
    return {
      ...base,
      background: orElse(Color.android.dynamic.surface, base.background),
      surface: orElse(Color.android.dynamic.surfaceContainer, base.surface),
      textPrimary: orElse(Color.android.dynamic.onSurface, base.textPrimary),
      border: orElse(Color.android.dynamic.outlineVariant, base.border),
    };
  }
  return base;
}

/**
 * Backgrounds, primary text and separators come from the platform, so that they look native.
 * The accent is the brand's, and secondary text is ours because the system one is too faint.
 */
export function themeColors(os: string, scheme: ColorScheme): ThemeColors {
  return platformColors(os, colors[scheme]);
}

export const transparent = 'transparent';

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

export const radius = { sm: 8, md: 12, lg: 20 } as const;

export const borderWidth = { thin: 1, thick: 2 } as const;

/** `ripple` is what Android draws over a touched or focused control, in the colour of its words. */
export const opacity = { pressed: 0.8, disabled: 0.5, ripple: 0.12 } as const;

/** An icon that is a button. */
export const icon = { size: 24 } as const;

/** What marks the chosen row of a set. */
export const mark = { size: 20, dot: 10, check: 17, box: 24 } as const;

/**
 * The platform's font. `dynamicTypeRamp` is the iOS text style whose growth each step follows.
 * No line heights: the platform picks one that fits the font, also at large text sizes and for
 * Arabic.
 */
export const typography = {
  largeTitle: { fontSize: 34, fontWeight: '700' },
  title: { fontSize: 22, fontWeight: '600' },
  headline: { fontSize: 17, fontWeight: '600' },
  body: { fontSize: 17, fontWeight: '400' },
  caption: { fontSize: 13, fontWeight: '400' },
  /** Money. Digits of equal width, so that amounts line up in a list. */
  amount: { fontSize: 20, fontWeight: '600', fontVariant: ['tabular-nums'] },
  /** The one amount that a screen is about. */
  total: { fontSize: 34, fontWeight: '700', fontVariant: ['tabular-nums'] },
  /** An amount in a long list, as heavy as the words beside it. */
  rowAmount: { fontSize: 17, fontWeight: '500', fontVariant: ['tabular-nums'] },
  /** The currency beside an amount, smaller than the number. */
  amountCurrency: { fontSize: 15, fontWeight: '600' },
} as const;

/**
 * The largest scale of the text in a header, which does not grow. It is the last size of iOS before
 * its accessibility sizes.
 */
export const headerTextScale = 1.353;

export const dynamicTypeRamp = {
  largeTitle: 'largeTitle',
  title: 'title2',
  headline: 'headline',
  body: 'body',
  caption: 'footnote',
  amount: 'title3',
  total: 'largeTitle',
  rowAmount: 'body',
  amountCurrency: 'subheadline',
} as const;

/** The smallest touch target: 44 pt on iOS, 48 dp on Android. */
export const minTouchTargetFor = (os: string): number => (os === 'android' ? 48 : 44);

export const minTouchTarget = minTouchTargetFor(Platform.OS);
