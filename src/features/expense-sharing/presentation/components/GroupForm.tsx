import { useCallback, useRef, useState, type ReactNode } from 'react';
import type { TextInputInstance } from 'react-native';

import { Button } from '@/shared/components/Button';
import { DateField } from '@/shared/components/DateField';
import { FormLayout } from '@/shared/components/FormLayout';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { TextField } from '@/shared/components/TextField';
import { useSubmission } from '@/shared/hooks/useSubmission';

import { formatDate, fromIsoDate, toIsoDate } from '../../domain/dates';
import type { GroupInput } from '../../domain/models/group';
import {
  SHARING_LIMITS,
  validateGroup,
  type GroupFormErrors,
  type GroupFormValues,
} from '../../domain/validation/sharingValidation';
import { describeSharingError } from '../errors';

interface GroupFormProps {
  initialValues: GroupFormValues;
  onSave: (input: GroupInput) => Promise<void>;
  onCancel: () => void;
  submitLabel: string;
  /** Extra content after the group details, e.g. member selection when creating. */
  children?: ReactNode;
  /** Lets the parent block saving, e.g. while members are still loading. */
  saveDisabled?: boolean;
}

const formatPicked = (date: Date) => formatDate(toIsoDate(date));

/** Shared Create/Edit group form. Validation comes from the domain layer. */
export function GroupForm({
  initialValues,
  onSave,
  onCancel,
  submitLabel,
  children,
  saveDisabled = false,
}: GroupFormProps) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<GroupFormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const nameRef = useRef<TextInputInstance>(null);
  const descriptionRef = useRef<TextInputInstance>(null);

  const onError = useCallback(
    (error: unknown) => setSaveError(describeSharingError('save group', error)),
    [],
  );
  const { busy, submit } = useSubmission({ onError });

  const setField = <K extends keyof GroupFormValues>(field: K, value: GroupFormValues[K]) => {
    setValues((current) => ({ ...current, [field]: value }));
    // A date change can fix a range error reported on the other date.
    setErrors((current) =>
      field === 'startDate' || field === 'endDate'
        ? { ...current, startDate: undefined, endDate: undefined }
        : { ...current, [field]: undefined },
    );
  };

  const save = () => {
    const result = validateGroup(values);
    if (!result.ok) {
      setErrors(result.errors);
      if (result.errors.name) {
        nameRef.current?.focus();
      }
      return;
    }
    setSaveError(null);
    void submit(() => onSave(result.value));
  };

  const start = values.startDate ? fromIsoDate(values.startDate) : null;
  const end = values.endDate ? fromIsoDate(values.endDate) : null;
  const hasErrors = Object.values(errors).some(Boolean);

  return (
    <FormLayout
      actions={
        <>
          {saveError ? <InlineNotice tone="danger" message={saveError} /> : null}
          {!saveError && hasErrors ? (
            <InlineNotice tone="danger" message="Check the highlighted fields and try again." />
          ) : null}
          <Button
            label={submitLabel}
            icon="check"
            onPress={save}
            busy={busy}
            disabled={saveDisabled}
          />
          <Button label="Cancel" variant="text" onPress={onCancel} disabled={busy} />
        </>
      }
    >
      <TextField
        ref={nameRef}
        label="Group name"
        required
        value={values.name}
        onChangeText={(text) => setField('name', text)}
        error={errors.name}
        placeholder="e.g. Goa trip, Flat 4B"
        maxLength={SHARING_LIMITS.groupNameMaxLength}
        autoCapitalize="sentences"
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
        onChangeText={(text) => setField('description', text)}
        error={errors.description}
        placeholder="What is this group for?"
        maxLength={SHARING_LIMITS.descriptionMaxLength}
        multiline
        editable={!busy}
      />
      <DateField
        label="Start date"
        optional
        value={start}
        onChange={(date) => setField('startDate', date ? toIsoDate(date) : null)}
        formatValue={formatPicked}
        error={errors.startDate}
        maximumDate={end ?? undefined}
        disabled={busy}
      />
      <DateField
        label="End date"
        optional
        value={end}
        onChange={(date) => setField('endDate', date ? toIsoDate(date) : null)}
        formatValue={formatPicked}
        error={errors.endDate}
        minimumDate={start ?? undefined}
        disabled={busy}
      />
      {children}
    </FormLayout>
  );
}
