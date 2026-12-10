import { useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState, type RefObject } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';

import { borderWidth, spacing, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Button } from '@/shared/components/Button';
import { FormLayout } from '@/shared/components/FormLayout';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { MessageView } from '@/shared/components/MessageView';
import { RequestGate } from '@/shared/components/RequestGate';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { TextField } from '@/shared/components/TextField';
import { confirmDestructive, notify } from '@/shared/feedback';
import { useSubmission } from '@/shared/hooks/useSubmission';
import { formatRupees, paiseToInput } from '@/shared/money';

import { useTrackerRepositories } from '../../data/useTrackerRepositories';
import { budgetProgress } from '../../domain/budgets';
import { isTrackerError } from '../../domain/errors';
import type { BudgetWithSpending } from '../../domain/models/budget';
import { selectableCategories, type Category } from '../../domain/models/category';
import { formatMonth, type YearMonth } from '../../domain/months';
import { parseAmount, previewAmount } from '../../domain/validation/amount';
import { validateBudget, type BudgetFormErrors } from '../../domain/validation/budgetValidation';
import { CategoryPicker } from '../components/CategoryPicker';
import {
  CATEGORY_CODES,
  describeTrackerError,
  TRACKER_MESSAGES,
  trackerErrorMessage,
} from '../errors';
import { useBudget, useBudgetChoices } from '../hooks/useTrackerQueries';
import { trackerRoutes } from '../routes';
import { BUDGET_STATUS, percentLabel, remainingLabel } from '../trackerLabels';

function AmountField({
  value,
  onChange,
  error,
  disabled,
  inputRef,
  onSubmit,
  autoFocus,
}: {
  value: string;
  onChange: (text: string) => void;
  error?: string;
  disabled: boolean;
  inputRef: RefObject<TextInputInstance | null>;
  onSubmit: () => void;
  autoFocus: boolean;
}) {
  const preview = previewAmount(value);
  return (
    <TextField
      ref={inputRef}
      label="Monthly limit (₹)"
      required
      value={value}
      onChangeText={onChange}
      error={error}
      placeholder="0.00"
      hint={preview !== null ? formatRupees(preview) : 'Up to 2 decimals, e.g. 5000'}
      keyboardType="decimal-pad"
      inputMode="decimal"
      maxLength={14}
      autoFocus={autoFocus}
      returnKeyType="done"
      onSubmitEditing={onSubmit}
      editable={!disabled}
    />
  );
}

export function AddBudgetScreen({ month }: { month: YearMonth }) {
  const router = useRouter();
  const { state, retry } = useBudgetChoices(month);

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <RequestGate
        state={state}
        onRetry={retry}
        loadingLabel="Loading categories"
        errorMessage={TRACKER_MESSAGES.loadCategories}
        notFound={{
          icon: 'shape-outline',
          title: 'No categories',
          message: TRACKER_MESSAGES.loadCategories,
          actionLabel: 'Back',
          onAction: router.back,
        }}
      >
        {({ budgeted, categories }) => {
          const options = selectableCategories(categories, 'expense').filter(
            (category) => !budgeted.has(category.id),
          );
          return options.length === 0 ? (
            <MessageView
              icon="wallet-outline"
              title="Nothing left to budget"
              message={`Every active expense category already has a budget for ${formatMonth(month)}. Add a category to budget for something new.`}
              actionLabel="Manage categories"
              onAction={() => router.push(trackerRoutes.categories)}
            />
          ) : (
            <AddBudgetForm month={month} options={options} />
          );
        }}
      </RequestGate>
    </Screen>
  );
}

function AddBudgetForm({ month, options }: { month: YearMonth; options: readonly Category[] }) {
  const router = useRouter();
  const { budgets } = useTrackerRepositories();
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [amount, setAmount] = useState('');
  const [errors, setErrors] = useState<BudgetFormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const amountRef = useRef<TextInputInstance>(null);

  const onError = useCallback((error: unknown) => {
    if (isTrackerError(error) && CATEGORY_CODES.includes(error.code)) {
      setErrors({ categoryId: trackerErrorMessage(error.code) });
      return;
    }
    setSaveError(describeTrackerError('create budget', error, TRACKER_MESSAGES.save));
  }, []);
  const { busy, submit } = useSubmission({ onError });

  const save = () => {
    const result = validateBudget({ categoryId, amount }, month);
    if (!result.ok) {
      setErrors(result.errors);
      if (result.errors.amount && !result.errors.categoryId) amountRef.current?.focus();
      return;
    }
    setSaveError(null);
    void submit(async () => {
      await budgets.create(result.value);
      notify('Budget set');
      router.back();
    });
  };

  return (
    <FormLayout
      actions={
        <>
          {saveError ? <InlineNotice tone="danger" message={saveError} /> : null}
          <Button label="Set budget" icon="check" onPress={save} busy={busy} />
          <Button label="Cancel" variant="text" onPress={router.back} disabled={busy} />
        </>
      }
    >
      <AppText variant="bodySmall" tone="secondary">
        For {formatMonth(month)} only. Expenses dated in this month count towards it.
      </AppText>
      <CategoryPicker
        label="Expense category"
        categories={options}
        value={categoryId}
        onChange={(id) => {
          setCategoryId(id);
          setErrors((current) => ({ ...current, categoryId: undefined }));
        }}
        error={errors.categoryId}
        disabled={busy}
      />
      <AmountField
        value={amount}
        onChange={(text) => {
          setAmount(text);
          setErrors((current) => ({ ...current, amount: undefined }));
        }}
        error={errors.amount}
        disabled={busy}
        inputRef={amountRef}
        onSubmit={save}
        autoFocus={false}
      />
    </FormLayout>
  );
}

export function EditBudgetScreen({ budgetId }: { budgetId: number | null }) {
  const router = useRouter();
  const { state, retry } = useBudget(budgetId);

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <RequestGate
        state={state}
        onRetry={retry}
        loadingLabel="Loading budget"
        errorMessage={TRACKER_MESSAGES.loadBudget}
        notFound={{
          icon: 'wallet-outline',
          title: 'Budget not found',
          message: TRACKER_MESSAGES.missingBudget,
          actionLabel: 'Back to Expense Tracker',
          onAction: () => router.dismissTo(trackerRoutes.home),
        }}
      >
        {(budget) => <EditBudgetForm key={budget.id} budget={budget} />}
      </RequestGate>
    </Screen>
  );
}

function EditBudgetForm({ budget }: { budget: BudgetWithSpending }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { budgets } = useTrackerRepositories();
  const [amount, setAmount] = useState(paiseToInput(budget.amountPaise));
  const [error, setError] = useState<string | undefined>();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const amountRef = useRef<TextInputInstance>(null);

  const onError = useCallback(
    (reason: unknown) =>
      setSaveError(describeTrackerError('edit budget', reason, TRACKER_MESSAGES.save)),
    [],
  );
  const { busy, submit } = useSubmission({ onError });

  // Live preview against what was already spent, using the amount being typed.
  const preview = useMemo(() => {
    const limit = previewAmount(amount);
    return limit === null ? null : budgetProgress(limit, budget.spentPaise);
  }, [amount, budget.spentPaise]);

  const save = () => {
    const result = parseAmount(amount);
    if (!result.ok) {
      setError(result.error);
      amountRef.current?.focus();
      return;
    }
    setSaveError(null);
    void submit(async () => {
      await budgets.updateAmount(budget.id, result.value);
      notify('Budget saved');
      router.back();
    });
  };

  const remove = async () => {
    setDeleting(true);
    setSaveError(null);
    try {
      await budgets.remove(budget.id);
      notify('Budget removed');
      router.back();
    } catch (reason) {
      setDeleting(false);
      setSaveError(describeTrackerError('remove budget', reason, TRACKER_MESSAGES.delete));
    }
  };

  const confirmRemove = () =>
    confirmDestructive({
      title: 'Remove this budget?',
      message: `The ${budget.category.name} budget for ${formatMonth(budget.month)} will be removed. Your transactions are not affected.`,
      confirmLabel: 'Remove',
      onConfirm: () => void remove(),
    });

  return (
    <FormLayout
      actions={
        <>
          {saveError ? <InlineNotice tone="danger" message={saveError} /> : null}
          <Button
            label="Save changes"
            icon="check"
            onPress={save}
            busy={busy}
            disabled={deleting}
          />
          <Button label="Cancel" variant="text" onPress={router.back} disabled={busy || deleting} />
          <View style={[styles.manage, { borderTopColor: colors.divider }]}>
            <Button
              label="Remove budget"
              variant="destructive"
              icon="trash-can-outline"
              onPress={confirmRemove}
              busy={deleting}
              disabled={busy}
              accessibilityHint="Asks for confirmation before removing"
            />
          </View>
        </>
      }
    >
      <View style={styles.heading}>
        <AppText accessibilityRole="header" variant="screenTitle">
          {budget.category.name}
          {budget.category.isArchived ? ' (archived)' : ''}
        </AppText>
        <AppText variant="bodySmall" tone="secondary">
          {formatMonth(budget.month)} · {formatRupees(budget.spentPaise)} spent so far
        </AppText>
      </View>
      <AmountField
        value={amount}
        onChange={(text) => {
          setAmount(text);
          setError(undefined);
        }}
        error={error}
        disabled={busy || deleting}
        inputRef={amountRef}
        onSubmit={save}
        autoFocus={false}
      />
      {preview ? (
        <InlineNotice
          tone={
            preview.status === 'over' ? 'danger' : preview.status === 'within' ? 'success' : 'info'
          }
          message={`${BUDGET_STATUS[preview.status].label}: ${percentLabel(preview.usedBp)} used, ${remainingLabel(preview)}.`}
        />
      ) : null}
    </FormLayout>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.xs },
  manage: { borderTopWidth: borderWidth.hairline, paddingTop: spacing.lg, marginTop: spacing.md },
});
