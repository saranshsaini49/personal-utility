import { useCallback, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';

import { spacing } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Button } from '@/shared/components/Button';
import { DateField } from '@/shared/components/DateField';
import { FormLayout } from '@/shared/components/FormLayout';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { SegmentedControl } from '@/shared/components/SegmentedControl';
import { TextField } from '@/shared/components/TextField';
import { formatDate, fromIsoDate, toIsoDate } from '@/shared/dates';
import { useSubmission } from '@/shared/hooks/useSubmission';
import { formatRupees } from '@/shared/money';

import { isTrackerError } from '../../domain/errors';
import { selectableCategories, type Category } from '../../domain/models/category';
import type { TransactionInput } from '../../domain/models/transaction';
import { previewAmount } from '../../domain/validation/amount';
import {
  firstInvalidField,
  TRANSACTION_FIELDS,
  TRANSACTION_LIMITS,
  validateTransaction,
  type TransactionFormErrors,
  type TransactionFormValues,
} from '../../domain/validation/transactionValidation';
import {
  CATEGORY_CODES,
  describeTrackerError,
  TRACKER_MESSAGES,
  trackerErrorMessage,
} from '../errors';
import { TYPE_SEGMENTS } from '../trackerLabels';

import { CategoryPicker } from './CategoryPicker';

interface TransactionFormProps {
  initialValues: TransactionFormValues;
  /** All categories; the form offers the active ones of the chosen type. */
  categories: readonly Category[];
  onSave: (input: TransactionInput) => Promise<void>;
  onCancel: () => void;
  onManageCategories: () => void;
  submitLabel: string;
}

const PLACEHOLDER = {
  expense: 'e.g. Lunch with team',
  income: 'e.g. November salary',
} as const;

/** Shared Add/Edit form for income and expenses. Validation comes from the domain layer. */
export function TransactionForm({
  initialValues,
  categories,
  onSave,
  onCancel,
  onManageCategories,
  submitLabel,
}: TransactionFormProps) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<TransactionFormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const amountRef = useRef<TextInputInstance>(null);
  const titleRef = useRef<TextInputInstance>(null);
  const notesRef = useRef<TextInputInstance>(null);

  const onError = useCallback((error: unknown) => {
    // Problems with the chosen category belong next to the category field.
    if (isTrackerError(error) && CATEGORY_CODES.includes(error.code)) {
      setErrors((current) => ({ ...current, categoryId: trackerErrorMessage(error.code) }));
      return;
    }
    setSaveError(describeTrackerError('save transaction', error, TRACKER_MESSAGES.save));
  }, []);
  const { busy, submit } = useSubmission({ onError });

  // Keep the category a transaction already has, even if it has been archived since.
  const options = useMemo(
    () => selectableCategories(categories, values.type, initialValues.categoryId),
    [categories, values.type, initialValues.categoryId],
  );
  const amountPreview = previewAmount(values.amount);

  const update = (
    patch: Partial<TransactionFormValues>,
    clear: (keyof TransactionFormErrors)[],
  ) => {
    setValues((current) => ({ ...current, ...patch }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of clear) delete next[key];
      return next;
    });
  };

  const save = () => {
    const result = validateTransaction(values);
    if (!result.ok) {
      setErrors(result.errors);
      const field = firstInvalidField(TRANSACTION_FIELDS, result.errors);
      const refs = { amount: amountRef, title: titleRef, notes: notesRef } as const;
      if (field === 'amount' || field === 'title' || field === 'notes') {
        refs[field].current?.focus();
      }
      return;
    }
    setSaveError(null);
    void submit(() => onSave(result.value));
  };

  const hasPickerError = errors.categoryId !== undefined || errors.date !== undefined;

  return (
    <FormLayout
      actions={
        <>
          {saveError ? <InlineNotice tone="danger" message={saveError} /> : null}
          {!saveError && hasPickerError ? (
            <InlineNotice
              tone="danger"
              message="Some details need fixing. Check the highlighted fields."
            />
          ) : null}
          <Button label={submitLabel} icon="check" onPress={save} busy={busy} />
          <Button label="Cancel" variant="text" onPress={onCancel} disabled={busy} />
        </>
      }
    >
      <SegmentedControl
        accessibilityLabel="Transaction type"
        segments={TYPE_SEGMENTS}
        value={values.type}
        onChange={(type) => {
          // Categories are per type, so a category of the other type can never carry over.
          if (type !== values.type) update({ type, categoryId: null }, ['categoryId', 'title']);
        }}
      />
      <TextField
        ref={amountRef}
        label="Amount (₹)"
        required
        value={values.amount}
        onChangeText={(amount) => update({ amount }, ['amount'])}
        error={errors.amount}
        placeholder="0.00"
        hint={
          amountPreview !== null ? formatRupees(amountPreview) : 'Up to 2 decimals, e.g. 125.50'
        }
        keyboardType="decimal-pad"
        inputMode="decimal"
        maxLength={14}
        autoFocus={initialValues.amount === ''}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => titleRef.current?.focus()}
        editable={!busy}
      />
      <TextField
        ref={titleRef}
        label="Description"
        required
        value={values.title}
        onChangeText={(title) => update({ title }, ['title'])}
        error={errors.title}
        placeholder={PLACEHOLDER[values.type]}
        maxLength={TRANSACTION_LIMITS.titleMaxLength}
        autoCapitalize="sentences"
        // The next fields are pickers, so "done" closes the keyboard to reveal them.
        returnKeyType="done"
        editable={!busy}
      />
      <View style={styles.categories}>
        <CategoryPicker
          label="Category"
          categories={options}
          value={values.categoryId}
          onChange={(categoryId) => update({ categoryId }, ['categoryId'])}
          error={errors.categoryId}
          disabled={busy}
        />
        {options.length === 0 ? (
          <AppText variant="caption" tone="secondary">
            No active {values.type} categories. Add or restore one in Manage categories.
          </AppText>
        ) : null}
        <View style={styles.manage}>
          <Button
            label="Manage categories"
            variant="text"
            onPress={onManageCategories}
            disabled={busy}
          />
        </View>
      </View>
      <DateField
        label="Date"
        value={fromIsoDate(values.date)}
        onChange={(picked) => picked && update({ date: toIsoDate(picked) }, ['date'])}
        formatValue={(picked) => formatDate(toIsoDate(picked))}
        error={errors.date}
        clearable={false}
        disabled={busy}
      />
      <TextField
        ref={notesRef}
        label="Notes"
        optional
        value={values.notes}
        onChangeText={(notes) => update({ notes }, ['notes'])}
        error={errors.notes}
        placeholder="Anything worth remembering"
        maxLength={TRANSACTION_LIMITS.notesMaxLength}
        multiline
        editable={!busy}
      />
    </FormLayout>
  );
}

const styles = StyleSheet.create({
  categories: { gap: spacing.xs },
  manage: { alignSelf: 'flex-start' },
});
