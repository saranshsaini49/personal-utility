import { useState, type Ref } from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';

import { borderWidth, radius, spacing, touchTarget, typography, useTheme } from '@/core/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

interface TextFieldProps extends Omit<TextInputProps, 'style' | 'placeholderTextColor'> {
  label: string;
  /** Marks the field visually as required. Required is the default expectation for labels. */
  required?: boolean;
  /** Shows an "Optional" tag and adds "(optional)" to the accessible name. */
  optional?: boolean;
  error?: string;
  /** Supporting text shown under the field when there is no error. */
  hint?: string;
  ref?: Ref<TextInputInstance>;
}

/** Labelled input with supporting text, an inline error, and a visible focus state. */
export function TextField({
  label,
  required = false,
  optional = false,
  error,
  hint,
  multiline,
  ref,
  onFocus,
  onBlur,
  ...inputProps
}: TextFieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);

  const borderColor = error ? colors.danger : focused ? colors.primary : colors.border;
  const accessibleName = optional ? `${label} (optional)` : label;

  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <AppText variant="label">
          {label}
          {required ? (
            <AppText variant="label" tone="danger">
              {' *'}
            </AppText>
          ) : null}
        </AppText>
        {optional ? (
          <AppText variant="caption" tone="muted">
            Optional
          </AppText>
        ) : null}
      </View>
      <TextInput
        ref={ref}
        accessibilityLabel={accessibleName}
        accessibilityHint={error ?? hint}
        multiline={multiline}
        placeholderTextColor={colors.textMuted}
        textAlignVertical={multiline ? 'top' : 'center'}
        cursorColor={colors.primary}
        selectionColor={colors.primarySoft}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          styles.input,
          typography.body,
          multiline && styles.multiline,
          {
            color: colors.textPrimary,
            backgroundColor: colors.surface,
            borderColor,
            borderWidth: focused || error ? borderWidth.thick : borderWidth.thin,
          },
        ]}
        {...inputProps}
      />
      {error ? (
        <View style={styles.message} accessibilityLiveRegion="polite">
          <Icon name="alert-circle-outline" size="sm" color="danger" />
          <AppText variant="caption" tone="danger" style={styles.messageText}>
            {error}
          </AppText>
        </View>
      ) : hint ? (
        <AppText variant="caption" tone="muted">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  input: {
    minHeight: touchTarget + spacing.xs,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  multiline: { minHeight: 120 },
  message: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  messageText: { flex: 1 },
});
