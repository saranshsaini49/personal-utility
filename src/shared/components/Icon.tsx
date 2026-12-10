import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

import { iconSize, useTheme, type ColorPalette } from '@/core/theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

interface IconProps {
  name: IconName;
  size?: keyof typeof iconSize;
  /** A theme color role. Defaults to secondary text. */
  color?: keyof ColorPalette;
}

/**
 * The app's single icon set (Material Community Icons, bundled with Expo).
 * Decorative by default: meaning must come from the surrounding label.
 */
export function Icon({ name, size = 'md', color = 'textSecondary' }: IconProps) {
  const { colors } = useTheme();
  return (
    <MaterialCommunityIcons
      name={name}
      size={iconSize[size]}
      color={colors[color]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
