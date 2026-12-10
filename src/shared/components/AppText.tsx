import { Text, type TextProps } from 'react-native';

import { typography, useTheme, type ColorPalette, type TypographyVariant } from '@/core/theme';

export type TextTone = 'primary' | 'secondary' | 'muted' | 'brand' | 'success' | 'danger';

const toneColor: Record<TextTone, keyof ColorPalette> = {
  primary: 'textPrimary',
  secondary: 'textSecondary',
  muted: 'textMuted',
  brand: 'primary',
  success: 'success',
  danger: 'danger',
};

export interface AppTextProps extends TextProps {
  variant?: TypographyVariant;
  tone?: TextTone;
}

/** Text with a typography token and a semantic color. Use instead of a bare <Text>. */
export function AppText({ variant = 'body', tone = 'primary', style, ...props }: AppTextProps) {
  const { colors } = useTheme();
  return (
    <Text style={[typography[variant], { color: colors[toneColor[tone]] }, style]} {...props} />
  );
}
