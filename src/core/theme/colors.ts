/**
 * Semantic color roles. Components use roles (e.g. `textSecondary`), never raw hex values,
 * so the palette can change in one place. Every role exists in both light and dark themes.
 */
export interface ColorPalette {
  /** App canvas behind all content. */
  background: string;
  /** Cards, inputs and other content surfaces. */
  surface: string;
  /** Surfaces that float above others (floating buttons, headers). */
  surfaceElevated: string;
  /** Quiet fills: progress tracks, icon buttons, pressed rows. */
  surfaceMuted: string;

  primary: string;
  /** Text and icons drawn on `primary`. */
  onPrimary: string;
  /** Low-emphasis primary tint: badges, icon tiles. */
  primarySoft: string;

  textPrimary: string;
  textSecondary: string;
  /** Placeholders and tertiary metadata. Still meets 4.5:1 contrast on `surface`. */
  textMuted: string;

  border: string;
  divider: string;

  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;

  disabled: string;
  onDisabled: string;
}

export const lightColors: ColorPalette = {
  background: '#F6F7F9',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#EEF0F4',

  primary: '#3B4FD8',
  onPrimary: '#FFFFFF',
  primarySoft: '#E9ECFC',

  textPrimary: '#12151C',
  textSecondary: '#4B5262',
  textMuted: '#6B7280',

  border: '#DFE2E8',
  divider: '#ECEEF2',

  success: '#1D7F54',
  successSoft: '#E3F3EB',
  warning: '#A15C00',
  warningSoft: '#FFF2DF',
  danger: '#C42B2B',
  dangerSoft: '#FCEAEA',

  disabled: '#E4E6EB',
  onDisabled: '#8D93A0',
};

export const darkColors: ColorPalette = {
  background: '#0F1115',
  surface: '#171A20',
  surfaceElevated: '#1F232B',
  surfaceMuted: '#242830',

  primary: '#9DABFF',
  onPrimary: '#0F1115',
  primarySoft: '#252B4A',

  textPrimary: '#F1F3F7',
  textSecondary: '#B4BAC6',
  textMuted: '#8C93A1',

  border: '#2D323C',
  divider: '#23272F',

  success: '#5FD39B',
  successSoft: '#163428',
  warning: '#F2B24C',
  warningSoft: '#3A2C12',
  danger: '#FF8A80',
  dangerSoft: '#3D1D1D',

  disabled: '#2A2E36',
  onDisabled: '#6E7584',
};

/** Background and initials color for a person avatar. */
export interface AvatarColor {
  background: string;
  foreground: string;
}

/**
 * Muted avatar tints, picked deterministically per person (see `avatarColorFor`).
 * Each pair keeps initials at >= 4.5:1 contrast. Same count in both themes, so a person
 * keeps the same hue when the theme changes.
 */
export const lightAvatarColors: readonly AvatarColor[] = [
  { background: '#E3E8FD', foreground: '#2F40B5' },
  { background: '#DDF2EA', foreground: '#17694A' },
  { background: '#FCE7D6', foreground: '#8F4410' },
  { background: '#F7E1EC', foreground: '#8E2A5C' },
  { background: '#E5E7EB', foreground: '#374151' },
  { background: '#E0F0F6', foreground: '#165E7A' },
  { background: '#EEE5FA', foreground: '#5B34A0' },
  { background: '#F4EDC9', foreground: '#6B5408' },
];

export const darkAvatarColors: readonly AvatarColor[] = [
  { background: '#28305A', foreground: '#C3CCFF' },
  { background: '#173A2E', foreground: '#9EE3C4' },
  { background: '#45291A', foreground: '#FBC9A3' },
  { background: '#432336', foreground: '#F5B8D5' },
  { background: '#2E323B', foreground: '#D4D8E0' },
  { background: '#173744', foreground: '#A8DCEF' },
  { background: '#33264A', foreground: '#D6C3F5' },
  { background: '#3A3317', foreground: '#EADB9C' },
];
