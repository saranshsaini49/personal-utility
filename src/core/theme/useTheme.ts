import { useColorScheme } from 'react-native';

import { darkColors, lightColors, type ColorPalette } from './colors';

export interface Theme {
  isDark: boolean;
  colors: ColorPalette;
}

/** Resolves the color palette from the Android system light/dark setting. */
export function useTheme(): Theme {
  const isDark = useColorScheme() === 'dark';
  return { isDark, colors: isDark ? darkColors : lightColors };
}
