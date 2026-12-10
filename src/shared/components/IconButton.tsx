import { Pressable, StyleSheet } from 'react-native';

import { radius, touchTarget, useTheme } from '@/core/theme';

import { Icon, type IconName } from './Icon';

interface IconButtonProps {
  icon: IconName;
  /** Required: icon-only controls must be named for screen readers. */
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
  /** Filled with a muted surface. Use for steppers; leave off for inline actions. */
  filled?: boolean;
}

/** 48dp square icon control. */
export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  disabled = false,
  filled = false,
}: IconButtonProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      android_ripple={{ color: colors.divider, borderless: !filled }}
      style={({ pressed }) => [
        styles.button,
        filled && { backgroundColor: colors.surfaceMuted },
        pressed && styles.pressed,
      ]}
    >
      <Icon name={icon} size="lg" color={disabled ? 'onDisabled' : 'textPrimary'} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pressed: { opacity: 0.7 },
});
