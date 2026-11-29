import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { useTheme, type ColorPalette } from '@/core/theme';

export type ButtonVariant = 'primary' | 'secondary' | 'danger';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  /** Shows a spinner and blocks presses, e.g. while saving. */
  busy?: boolean;
}

function variantColors(variant: ButtonVariant, colors: ColorPalette) {
  switch (variant) {
    case 'primary':
      return { background: colors.accent, border: colors.accent, text: colors.onAccent };
    case 'danger':
      return { background: 'transparent', border: colors.danger, text: colors.danger };
    case 'secondary':
      return { background: 'transparent', border: colors.border, text: colors.textPrimary };
  }
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  busy = false,
}: ButtonProps) {
  const { colors } = useTheme();
  const palette = variantColors(variant, colors);
  const inactive = disabled || busy;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: palette.background, borderColor: palette.border },
        (pressed || inactive) && styles.dimmed,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={palette.text} />
      ) : (
        <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    paddingHorizontal: 20,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 16, fontWeight: '600' },
  dimmed: { opacity: 0.6 },
});
