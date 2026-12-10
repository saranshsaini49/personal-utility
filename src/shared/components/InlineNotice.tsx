import { StyleSheet, View } from 'react-native';

import { radius, spacing, useTheme, type ColorPalette } from '@/core/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export type NoticeTone = 'info' | 'success' | 'danger';

const tones: Record<
  NoticeTone,
  { background: keyof ColorPalette; content: keyof ColorPalette; icon: IconName }
> = {
  info: { background: 'primarySoft', content: 'primary', icon: 'information-outline' },
  success: { background: 'successSoft', content: 'success', icon: 'check-circle-outline' },
  danger: { background: 'dangerSoft', content: 'danger', icon: 'alert-circle-outline' },
};

interface InlineNoticeProps {
  message: string;
  tone?: NoticeTone;
}

/** A short message inside a screen, e.g. why a save failed or what saving will do. */
export function InlineNotice({ message, tone = 'info' }: InlineNoticeProps) {
  const { colors } = useTheme();
  const style = tones[tone];

  return (
    <View
      accessibilityRole={tone === 'danger' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={[styles.notice, { backgroundColor: colors[style.background] }]}
    >
      <Icon name={style.icon} size="md" color={style.content} />
      <AppText variant="bodySmall" style={[styles.text, { color: colors[style.content] }]}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  text: { flex: 1 },
});
