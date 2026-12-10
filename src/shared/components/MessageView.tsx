import { StyleSheet, View } from 'react-native';

import { iconSize, layout, radius, spacing, useTheme, type ColorPalette } from '@/core/theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';

export type MessageTone = 'neutral' | 'danger';

interface MessageViewProps {
  title: string;
  message?: string;
  icon?: IconName;
  /** `danger` for errors. Neutral covers empty and not-found states. */
  tone?: MessageTone;
  actionLabel?: string;
  actionIcon?: IconName;
  onAction?: () => void;
}

const toneColors: Record<MessageTone, { tile: keyof ColorPalette; icon: keyof ColorPalette }> = {
  neutral: { tile: 'primarySoft', icon: 'primary' },
  danger: { tile: 'dangerSoft', icon: 'danger' },
};

/** Centered icon, title, message and optional action. For empty, error and not-found states. */
export function MessageView({
  title,
  message,
  icon,
  tone = 'neutral',
  actionLabel,
  actionIcon,
  onAction,
}: MessageViewProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.container} accessibilityRole={tone === 'danger' ? 'alert' : undefined}>
      {icon ? (
        <View style={[styles.tile, { backgroundColor: colors[toneColors[tone].tile] }]}>
          <Icon name={icon} size="xl" color={toneColors[tone].icon} />
        </View>
      ) : null}
      <View style={styles.text}>
        <AppText accessibilityRole="header" variant="sectionTitle" style={styles.center}>
          {title}
        </AppText>
        {message ? (
          <AppText variant="bodySmall" tone="secondary" style={styles.center}>
            {message}
          </AppText>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        // A definite width: a content-sized button can clip its label on Android.
        <View style={styles.action}>
          <Button label={actionLabel} icon={actionIcon} onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: layout.screenPaddingX + spacing.lg,
    paddingVertical: spacing.huge,
    gap: spacing.xl,
  },
  tile: {
    width: iconSize.hero + spacing.xxl,
    height: iconSize.hero + spacing.xxl,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { gap: spacing.sm, maxWidth: 320 },
  action: { alignSelf: 'stretch', maxWidth: 320, width: '100%', marginHorizontal: 'auto' },
  center: { textAlign: 'center' },
});
