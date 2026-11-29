import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { useTheme } from '@/core/theme';

const ALL_EDGES: readonly Edge[] = ['top', 'right', 'bottom', 'left'];

interface ScreenProps {
  children: ReactNode;
  /** Safe-area edges to inset. Screens under a native header omit 'top'. */
  edges?: readonly Edge[];
  /** Applies the standard 24px padding. Disable for screens that manage their own (lists). */
  padded?: boolean;
}

/** Full-screen container that applies the theme background and safe-area insets. */
export function Screen({ children, edges = ALL_EDGES, padded = true }: ScreenProps) {
  const { colors } = useTheme();

  return (
    <SafeAreaView
      edges={edges}
      style={[styles.container, padded && styles.padded, { backgroundColor: colors.background }]}
    >
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  padded: { padding: 24 },
});
