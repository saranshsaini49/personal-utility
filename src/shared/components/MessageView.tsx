import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/core/theme';

import { Button } from './Button';

interface MessageViewProps {
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}

/** Centered title, message and optional action. For empty, missing and error states. */
export function MessageView({ title, message, actionLabel, onAction }: MessageViewProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
        {title}
      </Text>
      {message ? (
        <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
      ) : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  title: { fontSize: 20, fontWeight: '700', textAlign: 'center' },
  message: { fontSize: 15, lineHeight: 22, textAlign: 'center', marginBottom: 8 },
});
