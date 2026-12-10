import { useCallback, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';

import { spacing } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Button } from '@/shared/components/Button';
import { FormLayout } from '@/shared/components/FormLayout';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { SegmentedControl } from '@/shared/components/SegmentedControl';
import { TextField } from '@/shared/components/TextField';
import { useSubmission } from '@/shared/hooks/useSubmission';

import { isTrackerError } from '../../domain/errors';
import type { CategoryInput } from '../../domain/models/category';
import {
  CATEGORY_LIMITS,
  validateCategory,
  type CategoryFormErrors,
  type CategoryFormValues,
} from '../../domain/validation/categoryValidation';
import { describeTrackerError, TRACKER_MESSAGES, trackerErrorMessage } from '../errors';
import { TYPE_LABEL, TYPE_SEGMENTS } from '../trackerLabels';

interface CategoryFormProps {
  initialValues: CategoryFormValues;
  /** Set when the type can no longer change, with the reason shown instead of the selector. */
  typeLockedReason?: string;
  onSave: (input: CategoryInput) => Promise<void>;
  onCancel: () => void;
  submitLabel: string;
  /** Extra actions after Save and Cancel, e.g. archive or delete. */
  children?: ReactNode;
}

/** Shared Create/Edit category form. */
export function CategoryForm({
  initialValues,
  typeLockedReason,
  onSave,
  onCancel,
  submitLabel,
  children,
}: CategoryFormProps) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<CategoryFormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const nameRef = useRef<TextInputInstance>(null);

  const onError = useCallback((error: unknown) => {
    if (isTrackerError(error, 'duplicate-name')) {
      setErrors({ name: trackerErrorMessage('duplicate-name') });
      nameRef.current?.focus();
      return;
    }
    setSaveError(describeTrackerError('save category', error, TRACKER_MESSAGES.save));
  }, []);
  const { busy, submit } = useSubmission({ onError });

  const save = () => {
    const result = validateCategory(values);
    if (!result.ok) {
      setErrors(result.errors);
      nameRef.current?.focus();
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
          {children}
        </>
      }
    >
      <TextField
        ref={nameRef}
        label="Name"
        required
        value={values.name}
        onChangeText={(name) => {
          setValues((current) => ({ ...current, name }));
          setErrors({});
        }}
        error={errors.name}
        placeholder="e.g. Pets"
        maxLength={CATEGORY_LIMITS.nameMaxLength}
        autoCapitalize="words"
        autoFocus={initialValues.name === ''}
        returnKeyType="done"
        onSubmitEditing={save}
        editable={!busy}
      />
      <View style={styles.section}>
        <AppText variant="label">Type</AppText>
        {typeLockedReason ? (
          <>
            <AppText variant="body">{TYPE_LABEL[values.type]}</AppText>
            <AppText variant="caption" tone="muted">
              {typeLockedReason}
            </AppText>
          </>
        ) : (
          <SegmentedControl
            accessibilityLabel="Category type"
            segments={TYPE_SEGMENTS}
            value={values.type}
            onChange={(type) => {
              setValues((current) => ({ ...current, type }));
              setErrors({});
            }}
          />
        )}
      </View>
    </FormLayout>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
});
