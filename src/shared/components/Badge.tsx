import { StyleSheet, View } from 'react-native';

import { radius, spacing, useTheme, type ColorPalette } from '@/core/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger';

const tones: Record<BadgeTone, { background: keyof ColorPalette; content: keyof ColorPalette }> = {
  neutral: { background: 'surfaceMuted', content: 'textSecondary' },
  brand: { background: 'primarySoft', content: 'primary' },
  success: { background: 'successSoft', content: 'success' },
  warning: { background: 'warningSoft', content: 'warning' },
  danger: { background: 'dangerSoft', content: 'danger' },
};

interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  icon?: IconName;
}

/** Small status tag. Meaning is carried by the text, never by color alone. */
export function Badge({ label, tone = 'neutral', icon }: BadgeProps) {
  const { colors } = useTheme();
  const { background, content } = tones[tone];

  return (
    <View style={[styles.badge, { backgroundColor: colors[background] }]}>
      {icon ? <Icon name={icon} size="sm" color={content} /> : null}
      <AppText variant="tag" style={{ color: colors[content] }}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + spacing.xxs,
    paddingVertical: spacing.xs,
  },
});
