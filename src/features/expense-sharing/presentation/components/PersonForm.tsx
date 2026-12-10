import { useCallback, useState, type ReactNode } from 'react';

import { Button } from '@/shared/components/Button';
import { FormLayout } from '@/shared/components/FormLayout';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { TextField } from '@/shared/components/TextField';
import { useSubmission } from '@/shared/hooks/useSubmission';

import { isSharingError } from '../../domain/errors';
import { SHARING_LIMITS, validatePersonName } from '../../domain/validation/sharingValidation';
import { describeSharingError } from '../errors';

interface PersonFormProps {
  initialName: string;
  onSave: (name: string) => Promise<void>;
  onCancel?: () => void;
  submitLabel: string;
  label?: string;
  hint?: string;
  /** Shown above the actions, e.g. archive controls on the edit screen. */
  footer?: ReactNode;
}

/** Name-only form shared by first-use setup, Add person and Edit person. */
export function PersonForm({
  initialName,
  onSave,
  onCancel,
  submitLabel,
  label = 'Name',
  hint,
  footer,
}: PersonFormProps) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | undefined>();
  const [saveError, setSaveError] = useState<string | null>(null);

  const onError = useCallback((reason: unknown) => {
    if (isSharingError(reason, 'duplicate-name')) {
      // Shown on the field: it is something the user can fix by changing the name.
      setError(describeSharingError('save person', reason));
    } else {
      setSaveError(describeSharingError('save person', reason));
    }
  }, []);
  const { busy, submit } = useSubmission({ onError });

  const save = () => {
    const result = validatePersonName(name);
    if (!result.ok) {
      setError(result.errors.name);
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
          {onCancel ? (
            <Button label="Cancel" variant="text" onPress={onCancel} disabled={busy} />
          ) : null}
          {footer}
        </>
      }
    >
      <TextField
        label={label}
        required
        value={name}
        onChangeText={(text) => {
          setName(text);
          setError(undefined);
        }}
        error={error}
        hint={hint}
        placeholder="e.g. Rahul"
        maxLength={SHARING_LIMITS.personNameMaxLength}
        autoCapitalize="words"
        autoFocus={initialName.length === 0}
        returnKeyType="done"
        onSubmitEditing={save}
        editable={!busy}
      />
    </FormLayout>
  );
}
