import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type AccessibilityRole } from 'react-native';

import { spacing, touchTarget, useTheme } from '@/core/theme';

import { AppText } from './AppText';

interface ListRowProps {
  title: string;
  subtitle?: string;
  /** Avatar or icon on the left. */
  leading?: ReactNode;
  /** Badge, chevron, checkbox or icon button on the right. */
  trailing?: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityRole?: AccessibilityRole;
  /** For checkbox rows. */
  checked?: boolean;
}

/**
 * One line in a list: leading visual, title and subtitle, trailing element. Rows sit on the
 * screen or inside one Card; they are not cards themselves. Pressable when `onPress` is set.
 */
export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  onPress,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  accessibilityRole,
  checked,
}: ListRowProps) {
  const { colors } = useTheme();
  const content = (
    <>
      {leading}
      <View style={styles.text}>
        <AppText variant="body" numberOfLines={1} tone={disabled ? 'muted' : 'primary'}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" tone="muted" numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
    </>
  );

  if (!onPress) {
    return (
      <View
        style={styles.row}
        accessible={Boolean(accessibilityLabel)}
        accessibilityLabel={accessibilityLabel}
      >
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole={accessibilityRole ?? 'button'}
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled, ...(checked === undefined ? {} : { checked }) }}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: colors.surfaceMuted }}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceMuted }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touchTarget + spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  text: { flex: 1, gap: spacing.xxs },
  // Centers trailing badges vertically (Badge aligns itself to the start of its container).
  trailing: { alignSelf: 'center' },
});
