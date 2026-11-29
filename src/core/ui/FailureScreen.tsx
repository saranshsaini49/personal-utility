import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/core/theme';

interface FailureScreenProps {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Technical detail. Pass it only in development builds. */
  diagnostics?: string;
}

/** Full-screen, theme-aware message for unrecoverable startup or render failures. */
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
      <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
      <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={[styles.button, { backgroundColor: colors.accent }]}
        >
          <Text style={[styles.buttonLabel, { color: colors.background }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
      {diagnostics ? (
        <Text selectable style={[styles.diagnostics, { color: colors.textSecondary }]}>
          {diagnostics}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  title: { fontSize: 20, fontWeight: '700', textAlign: 'center' },
  message: { fontSize: 15, lineHeight: 22, textAlign: 'center' },
  button: { paddingHorizontal: 20, paddingVertical: 12, borderRadius: 8, marginTop: 8 },
  buttonLabel: { fontSize: 15, fontWeight: '600' },
  diagnostics: { fontSize: 12, textAlign: 'center', marginTop: 16 },
});
