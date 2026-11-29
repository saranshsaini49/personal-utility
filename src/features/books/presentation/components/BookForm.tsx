import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { Button } from '@/shared/components/Button';
import { FormLayout } from '@/shared/components/FormLayout';
import { TextField } from '@/shared/components/TextField';

import {
  BOOK_LIMITS,
  type BookFormErrors,
  type BookFormValues,
  type ValidationResult,
} from '../../domain/validation/bookValidation';
import { BOOK_ERROR_MESSAGES, reportBooksError } from '../errors';

interface BookFormProps<T> {
  initialValues: BookFormValues;
  validate: (values: BookFormValues) => ValidationResult<T, BookFormErrors>;
  onSave: (value: T) => Promise<void>;
  onCancel: () => void;
  submitLabel: string;
  /** Edit only. Lets the user adjust the current page, e.g. after lowering the total. */
  showCurrentPage?: boolean;
}

/** Shared Add/Edit form. Validation comes from the domain layer; this only manages input state. */
export function BookForm<T>({
  initialValues,
  validate,
  onSave,
  onCancel,
  submitLabel,
  showCurrentPage = false,
}: BookFormProps<T>) {
  const { colors } = useTheme();
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<BookFormErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const setField = useCallback((field: keyof BookFormValues, text: string) => {
    setValues((current) => ({ ...current, [field]: text }));
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  }, []);

  const submit = async () => {
    const result = validate(values);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      await onSave(result.value);
    } catch (error) {
      reportBooksError('save book', error);
      setSaveError(BOOK_ERROR_MESSAGES.save);
      setSaving(false);
    }
  };

  return (
    <FormLayout>
      <TextField
        label="Title"
        value={values.title}
        onChangeText={(text) => setField('title', text)}
        error={errors.title}
        maxLength={BOOK_LIMITS.titleMaxLength}
        autoCapitalize="sentences"
        returnKeyType="next"
      />
      <TextField
        label="Author (optional)"
        value={values.author}
        onChangeText={(text) => setField('author', text)}
        error={errors.author}
        maxLength={BOOK_LIMITS.authorMaxLength}
        autoCapitalize="words"
        returnKeyType="next"
      />
      <TextField
        label="Total pages"
        value={values.totalPages}
        onChangeText={(text) => setField('totalPages', text)}
        error={errors.totalPages}
        keyboardType="number-pad"
        maxLength={6}
      />
      {showCurrentPage ? (
        <TextField
          label="Current page"
          value={values.currentPage}
          onChangeText={(text) => setField('currentPage', text)}
          error={errors.currentPage}
          hint="If you lower the total pages, lower this too. It must not be more than the total."
          keyboardType="number-pad"
          maxLength={6}
        />
      ) : null}
      <TextField
        label="Notes (optional)"
        value={values.notes}
        onChangeText={(text) => setField('notes', text)}
        error={errors.notes}
        maxLength={BOOK_LIMITS.notesMaxLength}
        multiline
      />
      {saveError ? (
        <Text accessibilityRole="alert" style={[styles.saveError, { color: colors.danger }]}>
          {saveError}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button label={submitLabel} onPress={submit} busy={saving} />
        <Button label="Cancel" variant="secondary" onPress={onCancel} disabled={saving} />
      </View>
    </FormLayout>
  );
}

const styles = StyleSheet.create({
  saveError: { fontSize: 14, lineHeight: 20 },
  actions: { gap: 12, marginTop: 4 },
});
