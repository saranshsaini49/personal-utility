import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { bookRoutes } from '@/features/books';
import { Screen } from '@/shared/components/Screen';

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  return (
    <Screen>
      <View style={styles.content}>
        <View style={[styles.accent, { backgroundColor: colors.accent }]} />
        <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
          {Constants.expoConfig?.name}
        </Text>
        <Text style={[styles.message, { color: colors.textSecondary }]}>
          Welcome. Your tools will live here, and they all work offline.
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Books"
          accessibilityHint="Opens your book library"
          onPress={() => router.push(bookRoutes.library)}
          style={({ pressed }) => [
            styles.module,
            { backgroundColor: colors.surface, borderColor: colors.border },
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.moduleTitle, { color: colors.textPrimary }]}>Books</Text>
          <Text style={[styles.moduleText, { color: colors.textSecondary }]}>
            Track what you are reading and how far along you are.
          </Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, justifyContent: 'center', gap: 12 },
  accent: { width: 40, height: 4, borderRadius: 2 },
  title: { fontSize: 32, fontWeight: '700' },
  message: { fontSize: 16, lineHeight: 24 },
  module: { marginTop: 20, borderWidth: 1, borderRadius: 14, padding: 18, gap: 4 },
  pressed: { opacity: 0.7 },
  moduleTitle: { fontSize: 18, fontWeight: '700' },
  moduleText: { fontSize: 14, lineHeight: 20 },
});
