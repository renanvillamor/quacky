/**
 * Quacky design tokens. "A still pond": misty neutrals tinted toward the brand's
 * deep teal, and one accent per theme: a pond teal in light mode, periwinkle in dark
 * mode (where a teal accent would sink into the teal surfaces). The duck's yellow
 * appears only as the brand duck itself.
 *
 * Components must read colors from `useTheme().colors`, never hard-code them.
 */

export type ColorScheme = 'light' | 'dark';
export type ThemePreference = 'system' | ColorScheme;

export interface Palette {
  /** Screen background. */
  pondmist: string;
  /** Raised surfaces: tiles, sheets, list groups, inputs. */
  shell: string;
  /** Primary text and icons. */
  reed: string;
  /** Secondary text, captions, inactive icons. */
  silt: string;
  /** The single accent: progress, primary actions, hit days. */
  speculum: string;
  /** Soft accent fill: ring track, secondary buttons, selected chips. */
  speculumTint: string;
  /** Text/icons placed on top of `speculum`. */
  onSpeculum: string;
  /** Hairlines between list rows. */
  divider: string;
  /** Errors. Kept muted so it fits the calm palette. */
  danger: string;
  /** Background for the error/offline banner. */
  dangerTint: string;
  /** Scrim behind sheets. */
  scrim: string;
  /** The brand duck's yellow (from the app icon). Decoration only, never text. */
  duck: string;
  /** The app icon's deep teal, behind the brand duck. */
  duckPond: string;
}

// Accent and text pairs are checked for contrast: text ≥ 4.5:1 on pondmist, shell and
// speculumTint; the accent also passes the dataviz palette checks for the charts.
const light: Palette = {
  pondmist: '#EEF3F1',
  shell: '#FAFCFB',
  reed: '#10302F',
  silt: '#56696A',
  speculum: '#00785C',
  speculumTint: '#DDF0EA',
  onSpeculum: '#FFFFFF',
  divider: '#DAE4E1',
  danger: '#A94442',
  dangerTint: '#F6E3E2',
  scrim: 'rgba(16, 48, 47, 0.35)',
  duck: '#FCD255',
  duckPond: '#094747',
};

// In dark mode the accent is periwinkle: a teal accent blended into the teal surfaces.
// Blue-violet keeps the calm, self-control feel (no appetite or warning cues, unlike
// yellow) while being a clearly different hue from the cards. The tint (secondary
// buttons, selected chips, slip-free cells) is a deep indigo; periwinkle on it is 5.9:1.
const dark: Palette = {
  pondmist: '#0C1C1B',
  shell: '#132928',
  reed: '#E4EEEC',
  silt: '#9AAFAC',
  speculum: '#A9B8FF',
  speculumTint: '#2C3866',
  onSpeculum: '#0C1C1B',
  divider: '#20393A',
  danger: '#E59A97',
  dangerTint: '#3A2427',
  scrim: 'rgba(0, 0, 0, 0.55)',
  duck: '#FCD255',
  duckPond: '#094747',
};

export const palettes: Record<ColorScheme, Palette> = { light, dark };

/** 4dp base grid. */
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

/** Radii vary with hierarchy: small controls are tighter, sheets are softest. */
export const radius = {
  sm: 8,
  md: 14,
  lg: 22,
  pill: 999,
} as const;

/** Android minimum touch target. */
export const MIN_TOUCH = 48;

export const fonts = {
  light: 'Figtree_300Light',
  regular: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
} as const;

/**
 * Type scale based on the classical scale (Bringhurst): 13 / 15 / 17 / 21 / 28 / 36,
 * plus the timer display. Sizes are in sp and scale with the system font size.
 */
export const type = {
  timer: { fontFamily: fonts.light, fontSize: 60, lineHeight: 68, letterSpacing: -1 },
  title: { fontFamily: fonts.semibold, fontSize: 28, lineHeight: 34, letterSpacing: -0.3 },
  heading: { fontFamily: fonts.semibold, fontSize: 21, lineHeight: 28 },
  body: { fontFamily: fonts.regular, fontSize: 17, lineHeight: 25 },
  bodyStrong: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 25 },
  label: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 21 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  figure: { fontFamily: fonts.semibold, fontSize: 21, lineHeight: 26 },
} as const;

export type TypeVariant = keyof typeof type;
