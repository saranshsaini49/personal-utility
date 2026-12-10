import { Pressable, StyleSheet, Text, View } from 'react-native';

import { layout, radius, spacing, touchTarget, typography, useTheme } from '@/core/theme';

interface FailureScreenProps {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Technical detail. Pass it only in development builds. */
  diagnostics?: string;
}

/**
 * Full-screen, theme-aware message for unrecoverable startup or render failures.
 * Lives in core (which may not import src/shared), so it uses tokens directly.
 */
export function FailureScreen({
  title,
  message,
  actionLabel,
  onAction,
  diagnostics,
}: FailureScreenProps) {
  const { colors } = useTheme();

  return (
    <View
      accessibilityRole="alert"
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <Text style={[typography.sectionTitle, styles.center, { color: colors.textPrimary }]}>
        {title}
      </Text>
      <Text style={[typography.body, styles.center, { color: colors.textSecondary }]}>
        {message}
      </Text>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={[styles.button, { backgroundColor: colors.primary }]}
        >
          <Text style={[typography.button, { color: colors.onPrimary }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
      {diagnostics ? (
        <Text
          selectable
          style={[
            typography.caption,
            styles.center,
            styles.diagnostics,
            { color: colors.textMuted },
          ]}
        >
          {diagnostics}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: layout.screenPaddingX + spacing.sm,
    gap: spacing.md,
  },
  center: { textAlign: 'center' },
  button: {
    minHeight: touchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    borderRadius: radius.md,
    marginTop: spacing.sm,
  },
  diagnostics: { marginTop: spacing.lg },
});
