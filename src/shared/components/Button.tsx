import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import {
  borderWidth,
  radius,
  spacing,
  touchTarget,
  useTheme,
  type ColorPalette,
} from '@/core/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'text' | 'destructive';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  disabled?: boolean;
  /** Shows a spinner and blocks presses, e.g. while saving. Prevents duplicate submissions. */
  busy?: boolean;
  accessibilityHint?: string;
}

interface VariantStyle {
  background: keyof ColorPalette | 'transparent';
  border: keyof ColorPalette | 'transparent';
  content: keyof ColorPalette;
}

/**
 * - primary: the one main action on a screen.
 * - secondary: supporting actions (filled, low emphasis).
 * - outline: alternatives next to a primary action.
 * - text: dismissive actions such as Cancel.
 * - destructive: irreversible actions. Always pair with a confirmation.
 */
const variants: Record<ButtonVariant, VariantStyle> = {
  primary: { background: 'primary', border: 'primary', content: 'onPrimary' },
  secondary: { background: 'primarySoft', border: 'primarySoft', content: 'primary' },
  outline: { background: 'transparent', border: 'border', content: 'textPrimary' },
  text: { background: 'transparent', border: 'transparent', content: 'primary' },
  destructive: { background: 'transparent', border: 'transparent', content: 'danger' },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  busy = false,
  accessibilityHint,
}: ButtonProps) {
  const { colors } = useTheme();
  const inactive = disabled || busy;
  const style = variants[variant];
  const filled = style.background !== 'transparent';

  const background =
    inactive && filled
      ? colors.disabled
      : style.background === 'transparent'
        ? 'transparent'
        : colors[style.background];
  const border =
    inactive && filled
      ? colors.disabled
      : style.border === 'transparent'
        ? 'transparent'
        : colors[style.border];
  const content: keyof ColorPalette = inactive ? 'onDisabled' : style.content;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy }}
      disabled={inactive}
      onPress={onPress}
      android_ripple={{ color: colors.surfaceMuted, foreground: true }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: background, borderColor: border },
        pressed && styles.pressed,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={colors[content]} />
      ) : (
        <View style={styles.content}>
          {icon ? <Icon name={icon} color={content} /> : null}
          <AppText
            variant="button"
            numberOfLines={1}
            // Android "highQuality" breaking under-measures semibold labels and clips the last word.
            textBreakStrategy="simple"
            style={{ color: colors[content] }}
          >
            {label}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.md,
    borderWidth: borderWidth.thin,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pressed: { opacity: 0.85 },
});
