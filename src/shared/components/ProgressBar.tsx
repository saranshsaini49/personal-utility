import { StyleSheet, View } from 'react-native';

import { radius, spacing, useTheme, type ColorPalette } from '@/core/theme';

interface ProgressBarProps {
  /** Completed fraction between 0 and 1. Values outside the range are clamped for drawing. */
  value: number;
  accessibilityLabel: string;
  /** A theme color role for the filled part. Defaults to `primary`. */
  color?: keyof ColorPalette;
  size?: 'sm' | 'md';
}

export function ProgressBar({
  value,
  accessibilityLabel,
  color = 'primary',
  size = 'sm',
}: ProgressBarProps) {
  const { colors } = useTheme();
  const percent = Number.isFinite(value) ? Math.min(Math.max(value, 0), 1) * 100 : 0;

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.floor(percent) }}
      style={[
        styles.track,
        size === 'md' && styles.trackMd,
        { backgroundColor: colors.surfaceMuted },
      ]}
    >
      <View style={[styles.fill, { width: `${percent}%`, backgroundColor: colors[color] }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: spacing.xs + spacing.xxs, borderRadius: radius.pill, overflow: 'hidden' },
  trackMd: { height: spacing.sm + spacing.xxs },
  fill: { height: '100%', borderRadius: radius.pill },
});
