import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { spacing, useTheme } from '@/core/theme';

export function LoadingView({ label = 'Loading' }: { label?: string }) {
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      <ActivityIndicator accessibilityLabel={label} color={colors.primary} size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl },
});
