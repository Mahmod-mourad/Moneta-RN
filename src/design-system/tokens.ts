/** The only place for raw colors and sizes. Module 1 grows it into the full Design System. */
export const colors = {
  light: { background: '#FFFFFF', text: '#111827' },
  dark: { background: '#0B0F19', text: '#F9FAFB' },
} as const;

export const spacing = { md: 16 } as const;
export const typography = { title: 28 } as const;
