import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/core/theme';

interface ProgressBarProps {
  /** Completed fraction between 0 and 1. Values outside the range are clamped for drawing. */
  value: number;
  accessibilityLabel: string;
  color?: string;
}

export function ProgressBar({ value, accessibilityLabel, color }: ProgressBarProps) {
  const { colors } = useTheme();
  const percent = Math.min(Math.max(value, 0), 1) * 100;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.floor(percent) }}
      style={[styles.track, { backgroundColor: colors.border }]}
    >
      <View
        style={[styles.fill, { width: `${percent}%`, backgroundColor: color ?? colors.accent }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
});
