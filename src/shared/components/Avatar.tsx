import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { iconSize, radius, spacing, useTheme } from '@/core/theme';

import { AppText } from './AppText';

const SIZES = { md: iconSize.xl + spacing.sm, lg: iconSize.hero } as const;

interface AvatarProps {
  /** Text shown inside, usually one or two initials. */
  initials: string;
  /**
   * A stable number (e.g. a database id) that picks the color. The same seed always gets the
   * same color, so renaming someone does not change their avatar.
   */
  colorSeed: number;
  size?: keyof typeof SIZES;
}

/** Index into the avatar palette for a seed. Exported for tests. */
export function avatarColorIndex(seed: number, paletteSize: number): number {
  // Ids are sequential, so plain modulo gives consecutive people different colors.
  const index = Math.trunc(seed) % paletteSize;
  return index < 0 ? index + paletteSize : index;
}

/** Decorative initials avatar. The person's name must be shown or announced next to it. */
export const Avatar = memo(function Avatar({ initials, colorSeed, size = 'md' }: AvatarProps) {
  const { avatarColors } = useTheme();
  const color = avatarColors[avatarColorIndex(colorSeed, avatarColors.length)]!;
  const dimension = SIZES[size];

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.avatar,
        { width: dimension, height: dimension, backgroundColor: color.background },
      ]}
    >
      <AppText
        variant={size === 'lg' ? 'sectionTitle' : 'label'}
        style={{ color: color.foreground }}
      >
        {initials}
      </AppText>
    </View>
  );
});

const styles = StyleSheet.create({
  avatar: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
