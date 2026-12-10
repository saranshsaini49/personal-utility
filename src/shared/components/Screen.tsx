import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { layout, useTheme } from '@/core/theme';

const ALL_EDGES: readonly Edge[] = ['top', 'right', 'bottom', 'left'];
/** For screens under the native stack header, which already handles the top inset. */
export const BELOW_HEADER_EDGES: readonly Edge[] = ['left', 'right', 'bottom'];

interface ScreenProps {
  children: ReactNode;
  /** Safe-area edges to inset. Screens under a native header use BELOW_HEADER_EDGES. */
  edges?: readonly Edge[];
  /** Applies the standard screen padding. Disable for screens that scroll or manage their own. */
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
  padded: { paddingHorizontal: layout.screenPaddingX, paddingVertical: layout.screenPaddingY },
});
