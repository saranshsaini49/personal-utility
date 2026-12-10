import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Pressable, StyleSheet, View } from 'react-native';

import { borderWidth, radius, spacing, touchTarget, useTheme } from '@/core/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { IconButton } from './IconButton';

interface DateFieldProps {
  label: string;
  /** The selected day, or null. */
  value: Date | null;
  /** Called with the chosen day at local midnight, or null when cleared. */
  onChange: (value: Date | null) => void;
  /** Text shown for the chosen day. */
  formatValue: (value: Date) => string;
  placeholder?: string;
  optional?: boolean;
  error?: string;
  minimumDate?: Date;
  maximumDate?: Date;
  disabled?: boolean;
  /** Shows a clear button when a date is set. Turn off for required dates. */
  clearable?: boolean;
}

/**
 * Field that opens the native Android date picker. Typing dates is avoided entirely, so the
 * value is always a real calendar day. A clear button removes an optional date.
 */
export function DateField({
  label,
  value,
  onChange,
  formatValue,
  placeholder = 'Choose a date',
  optional = false,
  error,
  minimumDate,
  maximumDate,
  disabled = false,
  clearable = true,
}: DateFieldProps) {
  const { colors } = useTheme();

  const open = () =>
    DateTimePickerAndroid.open({
      mode: 'date',
      value: value ?? new Date(),
      minimumDate,
      maximumDate,
      onChange: (event, date) => {
        if (event.type === 'set' && date) {
          onChange(new Date(date.getFullYear(), date.getMonth(), date.getDate()));
        }
      },
    });

  const text = value ? formatValue(value) : placeholder;
  const accessibleName = `${label}${optional ? ' (optional)' : ''}: ${value ? text : 'not set'}`;

  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <AppText variant="label">{label}</AppText>
        {optional ? (
          <AppText variant="caption" tone="muted">
            Optional
          </AppText>
        ) : null}
      </View>
      <View
        style={[
          styles.input,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.border,
            borderWidth: error ? borderWidth.thick : borderWidth.thin,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibleName}
          accessibilityHint="Opens a date picker"
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={open}
          // Android otherwise keeps a grey focus highlight on the field after the dialog closes.
          focusable={false}
          android_ripple={{ color: colors.surfaceMuted }}
          style={styles.pressable}
        >
          <Icon name="calendar-blank-outline" color="textMuted" />
          <AppText variant="body" tone={value ? 'primary' : 'muted'} style={styles.value}>
            {text}
          </AppText>
        </Pressable>
        {value && clearable && !disabled ? (
          <IconButton
            icon="close"
            accessibilityLabel={`Clear ${label.toLowerCase()}`}
            onPress={() => onChange(null)}
          />
        ) : null}
      </View>
      {error ? (
        <View style={styles.message} accessibilityLiveRegion="polite">
          <Icon name="alert-circle-outline" size="sm" color="danger" />
          <AppText variant="caption" tone="danger" style={styles.value}>
            {error}
          </AppText>
        </View>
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
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: spacing.xs,
    // Clips the pressable's ripple to the rounded border.
    overflow: 'hidden',
  },
  pressable: {
    flex: 1,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  value: { flex: 1 },
  message: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
});
