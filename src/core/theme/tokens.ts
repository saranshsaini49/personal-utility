import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';

/**
 * Design System v1 tokens. Screens and components use these instead of literal numbers.
 * Colors are theme-dependent and come from `useTheme()`; everything here is the same in
 * light and dark mode.
 */

/** 4-point spacing scale. */
export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

/** Layout rhythm built from the scale. */
export const layout = {
  /** Horizontal padding of every screen. */
  screenPaddingX: spacing.xl,
  /** Top/bottom padding of scrolling screen content. */
  screenPaddingY: spacing.xl,
  /** Gap between major sections of a screen. */
  sectionGap: spacing.xxl,
  /** Gap between fields in a form, or items in a list. */
  stackGap: spacing.lg,
  /** Inner padding of cards. */
  cardPadding: spacing.lg,
  /** Space reserved under lists so a floating button never covers the last item. */
  fabClearance: 96,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const borderWidth = {
  hairline: StyleSheet.hairlineWidth,
  thin: 1,
  /** Focused or invalid inputs. */
  thick: 2,
} as const;

export const iconSize = {
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
  hero: 48,
} as const;

/** Minimum touch target (Android Material guideline: 48dp). */
export const touchTarget = 48;

/**
 * Elevation levels. Used sparingly: most surfaces rely on borders, not shadows.
 * `elevation` drives Android shadows; the shadow* keys are kept for completeness.
 */
export const elevation = {
  none: {},
  raised: {
    elevation: 2,
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  floating: {
    elevation: 6,
    shadowColor: '#000000',
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
} as const satisfies Record<string, ViewStyle>;

/** Typography scale. Uses the platform font (Roboto on Android). Nothing below 12sp. */
export const typography = {
  /** Large figures such as a reading percentage. */
  metric: { fontSize: 34, lineHeight: 40, fontWeight: '700', letterSpacing: -0.5 },
  /** Home screen app name. */
  display: { fontSize: 30, lineHeight: 36, fontWeight: '700', letterSpacing: -0.4 },
  /** Main title of a screen's content, e.g. a book title on its details screen. */
  screenTitle: { fontSize: 24, lineHeight: 30, fontWeight: '700', letterSpacing: -0.2 },
  sectionTitle: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  cardTitle: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  bodySmall: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  /** Form labels and button text. */
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  button: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  /** Badges and other short uppercase-free tags. */
  tag: { fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.2 },
} as const satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;
