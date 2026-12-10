import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';

import { layout, spacing } from '@/core/theme';

interface FormLayoutProps {
  children: ReactNode;
  /** Actions shown after the fields (Save / Cancel). */
  actions?: ReactNode;
}

/**
 * Scrollable form body that stays above the keyboard. Taps on buttons register while the
 * keyboard is open instead of only dismissing it, and dragging the form hides the keyboard.
 */
export function FormLayout({ children, actions }: FormLayoutProps) {
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.flex}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.fields}>{children}</View>
        {actions ? <View style={styles.actions}>{actions}</View> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: layout.screenPaddingY,
    paddingBottom: spacing.xxxl,
    gap: layout.sectionGap,
  },
  fields: { gap: layout.stackGap + spacing.xs },
  actions: { gap: spacing.sm },
});
