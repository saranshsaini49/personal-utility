import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type TextInputInstance } from 'react-native';

import { borderWidth, radius, spacing, touchTarget, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Button } from '@/shared/components/Button';
import { FormLayout } from '@/shared/components/FormLayout';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { SegmentedControl } from '@/shared/components/SegmentedControl';
import { TextField } from '@/shared/components/TextField';
import { useSubmission } from '@/shared/hooks/useSubmission';

import type { HabitInput } from '../../domain/models/habit';
import { WEEKDAY_LONG, WEEKDAY_SHORT, WEEKDAYS, type Weekday } from '../../domain/schedule';
import {
  HABIT_LIMITS,
  validateHabit,
  type HabitFormErrors,
  type HabitFormValues,
} from '../../domain/validation/habitValidation';
import { describeHabitError, HABIT_MESSAGES } from '../errors';

const FREQUENCIES = [
  { value: 'daily', label: 'Every day' },
  { value: 'weekly', label: 'Selected days' },
] as const;

interface HabitFormProps {
  initialValues: HabitFormValues;
  onSave: (input: HabitInput) => Promise<void>;
  onCancel: () => void;
  submitLabel: string;
  /** Shown under the schedule when editing, e.g. how changes affect history. */
  scheduleNote?: string;
}

/** Shared Create/Edit habit form. Validation comes from the domain layer. */
export function HabitForm({
  initialValues,
  onSave,
  onCancel,
  submitLabel,
  scheduleNote,
}: HabitFormProps) {
  const { colors } = useTheme();
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<HabitFormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const nameRef = useRef<TextInputInstance>(null);
  const descriptionRef = useRef<TextInputInstance>(null);
  const onError = useCallback(
    (error: unknown) => setSaveError(describeHabitError('save', error, HABIT_MESSAGES.save)),
    [],
  );
  const { busy, submit } = useSubmission({ onError });

  const update = (patch: Partial<HabitFormValues>, clear: keyof HabitFormErrors) => {
    setValues((current) => ({ ...current, ...patch }));
    setErrors((current) => ({ ...current, [clear]: undefined }));
  };

  const toggleDay = (day: Weekday) =>
    update(
      {
        weekdays: values.weekdays.includes(day)
          ? values.weekdays.filter((d) => d !== day)
          : [...values.weekdays, day].sort(),
      },
      'weekdays',
    );

  const save = () => {
    const result = validateHabit(values);
    if (!result.ok) {
      setErrors(result.errors);
      if (result.errors.name) {
        nameRef.current?.focus();
      } else if (result.errors.description) {
        descriptionRef.current?.focus();
      }
      return;
    }
    setSaveError(null);
    void submit(() => onSave(result.value));
  };

  return (
    <FormLayout
      actions={
        <>
          {saveError ? <InlineNotice tone="danger" message={saveError} /> : null}
          <Button label={submitLabel} icon="check" onPress={save} busy={busy} />
          <Button label="Cancel" variant="text" onPress={onCancel} disabled={busy} />
        </>
      }
    >
      <TextField
        ref={nameRef}
        label="Name"
        required
        value={values.name}
        onChangeText={(name) => update({ name }, 'name')}
        error={errors.name}
        placeholder="e.g. Read 20 pages"
        maxLength={HABIT_LIMITS.nameMaxLength}
        autoCapitalize="sentences"
        autoFocus={initialValues.name === ''}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => descriptionRef.current?.focus()}
        editable={!busy}
      />
      <TextField
        ref={descriptionRef}
        label="Description"
        optional
        value={values.description}
        onChangeText={(description) => update({ description }, 'description')}
        error={errors.description}
        placeholder="Why it matters, or how you'll do it"
        maxLength={HABIT_LIMITS.descriptionMaxLength}
        multiline
        editable={!busy}
      />

      <View style={styles.section}>
        <AppText accessibilityRole="header" variant="label">
          Schedule
        </AppText>
        <SegmentedControl
          accessibilityLabel="How often"
          segments={FREQUENCIES}
          value={values.frequency}
          onChange={(frequency) => update({ frequency }, 'weekdays')}
        />
        {values.frequency === 'weekly' ? (
          <View style={styles.days} accessibilityLabel="Days of the week">
            {WEEKDAYS.map((day) => {
              const selected = values.weekdays.includes(day);
              return (
                <Pressable
                  key={day}
                  accessibilityRole="checkbox"
                  accessibilityLabel={WEEKDAY_LONG[day]}
                  accessibilityState={{ checked: selected, disabled: busy }}
                  disabled={busy}
                  onPress={() => toggleDay(day)}
                  style={[
                    styles.day,
                    selected
                      ? { backgroundColor: colors.primary, borderColor: colors.primary }
                      : { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <AppText
                    variant="label"
                    style={{ color: selected ? colors.onPrimary : colors.textPrimary }}
                  >
                    {WEEKDAY_SHORT[day].slice(0, 2)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        {errors.weekdays ? <InlineNotice tone="danger" message={errors.weekdays} /> : null}
        {scheduleNote ? (
          <AppText variant="caption" tone="muted">
            {scheduleNote}
          </AppText>
        ) : null}
      </View>
    </FormLayout>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  days: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.xs },
  day: {
    flex: 1,
    minHeight: touchTarget,
    borderRadius: radius.md,
    borderWidth: borderWidth.thin,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
