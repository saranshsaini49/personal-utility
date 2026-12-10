import { Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { elevation, layout, radius, spacing, touchTarget, useTheme } from '@/core/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

interface FloatingActionButtonProps {
  label: string;
  icon: IconName;
  onPress: () => void;
}

/**
 * Android extended floating action button for a screen's primary create action.
 * Lists under it should reserve `layout.fabClearance` bottom padding.
 */
export function FloatingActionButton({ label, icon, onPress }: FloatingActionButtonProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={{ color: colors.primarySoft, foreground: true }}
      style={({ pressed }) => [
        styles.fab,
        elevation.floating,
        {
          backgroundColor: colors.primary,
          bottom: insets.bottom + spacing.xl,
          right: layout.screenPaddingX,
        },
        pressed && styles.pressed,
      ]}
    >
      <Icon name={icon} size="lg" color="onPrimary" />
      <AppText
        variant="button"
        numberOfLines={1}
        // Android "highQuality" breaking under-measures semibold labels and clips the last word.
        textBreakStrategy="simple"
        style={{ color: colors.onPrimary }}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    minHeight: touchTarget + spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xl,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.9 },
});
