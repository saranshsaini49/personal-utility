import { useColorScheme } from 'react-native';

import {
  darkAvatarColors,
  darkColors,
  lightAvatarColors,
  lightColors,
  type AvatarColor,
  type ColorPalette,
} from './colors';

export interface Theme {
  isDark: boolean;
  colors: ColorPalette;
  avatarColors: readonly AvatarColor[];
}

/** Resolves the color palette from the Android system light/dark setting. */
export function useTheme(): Theme {
  const isDark = useColorScheme() === 'dark';
  return isDark
    ? { isDark, colors: darkColors, avatarColors: darkAvatarColors }
    : { isDark, colors: lightColors, avatarColors: lightAvatarColors };
}
