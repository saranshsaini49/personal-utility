import { useCallback, useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';

import { Button } from '@/shared/components/Button';
import { FormLayout } from '@/shared/components/FormLayout';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { TextField } from '@/shared/components/TextField';

import {
  BOOK_LIMITS,
  type BookFormErrors,
  type BookFormValues,
  type ValidationResult,
} from '../../domain/validation/bookValidation';
import { BOOK_ERROR_MESSAGES, reportBooksError } from '../errors';

type Field = keyof BookFormValues;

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
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<BookFormErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const titleRef = useRef<TextInputInstance>(null);
  const authorRef = useRef<TextInputInstance>(null);
  const totalPagesRef = useRef<TextInputInstance>(null);
  const currentPageRef = useRef<TextInputInstance>(null);
  const notesRef = useRef<TextInputInstance>(null);
  // State updates are not visible until the next render, so two taps in the same frame would
  // both pass a `saving` check. This ref closes that gap.
  const submitting = useRef(false);

  // Fields in screen order. Drives "next" on the keyboard and focusing the first error.
  const order: Field[] = showCurrentPage
    ? ['title', 'author', 'totalPages', 'currentPage', 'notes']
    : ['title', 'author', 'totalPages', 'notes'];

  const setField = useCallback((field: Field, text: string) => {
    setValues((current) => ({ ...current, [field]: text }));
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  }, []);

  /** Only call from event handlers: reads refs. */
  const focusField = (field: Field | undefined) => {
    const refs = {
      title: titleRef,
      author: authorRef,
      totalPages: totalPagesRef,
      currentPage: currentPageRef,
      notes: notesRef,
    };
    if (field) {
      refs[field].current?.focus();
    }
  };
  const focusNext = (field: Field) => focusField(order[order.indexOf(field) + 1]);

  const submit = async () => {
    if (submitting.current) {
      return;
    }
    const result = validate(values);
    if (!result.ok) {
      setErrors(result.errors);
      focusField(order.find((field) => result.errors[field]));
      return;
    }
    submitting.current = true;
    setSaving(true);
    setSaveError(null);
    try {
      await onSave(result.value);
    } catch (error) {
      reportBooksError('save book', error);
      setSaveError(BOOK_ERROR_MESSAGES.save);
      setSaving(false);
      submitting.current = false;
    }
  };

  const hasErrors = Object.values(errors).some(Boolean);
  return (
    <FormLayout
      actions={
        <>
          {saveError ? <InlineNotice tone="danger" message={saveError} /> : null}
          {!saveError && hasErrors ? (
            <InlineNotice tone="danger" message="Check the highlighted fields and try again." />
          ) : null}
          <Button label={submitLabel} icon="check" onPress={submit} busy={saving} />
          <Button label="Cancel" variant="text" onPress={onCancel} disabled={saving} />
        </>
      }
    >
      <TextField
        ref={titleRef}
        label="Title"
        required
        value={values.title}
        onChangeText={(text) => setField('title', text)}
        error={errors.title}
        placeholder="e.g. The Hobbit"
        maxLength={BOOK_LIMITS.titleMaxLength}
        autoCapitalize="sentences"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => focusNext('title')}
        editable={!saving}
      />
      <TextField
        ref={authorRef}
        label="Author"
        optional
        value={values.author}
        onChangeText={(text) => setField('author', text)}
        error={errors.author}
        placeholder="e.g. J.R.R. Tolkien"
        maxLength={BOOK_LIMITS.authorMaxLength}
        autoCapitalize="words"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => focusNext('author')}
        editable={!saving}
      />
      <TextField
        ref={totalPagesRef}
        label="Total pages"
        required
        value={values.totalPages}
        onChangeText={(text) => setField('totalPages', text)}
        error={errors.totalPages}
        hint="Whole number, like 320."
        placeholder="320"
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={6}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => focusNext('totalPages')}
        editable={!saving}
      />
      {showCurrentPage ? (
        <TextField
          ref={currentPageRef}
          label="Current page"
          required
          value={values.currentPage}
          onChangeText={(text) => setField('currentPage', text)}
          error={errors.currentPage}
          hint="Can't be more than the total pages. Lower it if you reduce the total."
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={6}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => focusNext('currentPage')}
          editable={!saving}
        />
      ) : null}
      <TextField
        ref={notesRef}
        label="Notes"
        optional
        value={values.notes}
        onChangeText={(text) => setField('notes', text)}
        error={errors.notes}
        placeholder="Thoughts, quotes, where you got it…"
        maxLength={BOOK_LIMITS.notesMaxLength}
        multiline
        editable={!saving}
      />
    </FormLayout>
  );
}
