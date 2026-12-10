import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { borderWidth, spacing, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Button } from '@/shared/components/Button';
import { DateField } from '@/shared/components/DateField';
import { FormLayout } from '@/shared/components/FormLayout';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { SegmentedControl } from '@/shared/components/SegmentedControl';
import { TextField } from '@/shared/components/TextField';
import { useSubmission } from '@/shared/hooks/useSubmission';

import { formatDate, fromIsoDate, toIsoDate } from '../../domain/dates';
import type { ExpenseInput } from '../../domain/models/expense';
import { compareForDisplay, type PersonSummary } from '../../domain/models/person';
import { formatPercent, formatRupees, FULL_PERCENT_BP } from '../../domain/money';
import type { SplitMethod } from '../../domain/split';
import {
  describeDifference,
  EXPENSE_LIMITS,
  previewExpense,
  validateExpense,
  type ExpenseFormErrors,
  type ExpenseFormValues,
} from '../../domain/validation/expenseValidation';
import { describeSharingError } from '../errors';

import { MemberAmountRow } from './MemberAmountRow';

const SPLIT_SEGMENTS = [
  { value: 'equal', label: 'Equal' },
  { value: 'exact', label: 'Exact' },
  { value: 'percent', label: '%' },
  { value: 'shares', label: 'Shares' },
] as const satisfies readonly { value: SplitMethod; label: string }[];

const SPLIT_HELP: Record<SplitMethod, string> = {
  equal:
    'Everyone ticked pays the same. If it doesn’t divide exactly, the extra paise go to whoever was added to the app first.',
  exact: 'Enter what each person owes. The amounts must add up to the total.',
  percent: 'Enter each person’s percentage. They must add up to 100%.',
  shares: 'Give each person a number of shares, e.g. 2 for a couple. The total is split by ratio.',
};

interface ExpenseFormProps {
  initialValues: ExpenseFormValues;
  /** Members who can be picked, including archived people already on this expense. */
  members: readonly PersonSummary[];
  /** People already on the expense being edited; archived ones stay selectable. */
  existingPersonIds?: ReadonlySet<number>;
  onSave: (input: ExpenseInput) => Promise<void>;
  onCancel: () => void;
  submitLabel: string;
}

type Status = { tone: 'success' | 'danger' | 'info'; text: string };

/** Shared Add/Edit expense form. All arithmetic and validation come from the domain layer. */
export function ExpenseForm({
  initialValues,
  members,
  existingPersonIds = new Set(),
  onSave,
  onCancel,
  submitLabel,
}: ExpenseFormProps) {
  const { colors } = useTheme();
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<ExpenseFormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  const onError = useCallback(
    (error: unknown) => setSaveError(describeSharingError('save expense', error)),
    [],
  );
  const { busy, submit } = useSubmission({ onError });

  const people = useMemo(() => [...members].sort(compareForDisplay), [members]);
  const preview = useMemo(() => previewExpense(values), [values]);
  const shareById = useMemo(
    () => new Map(preview.allocations?.map((a) => [a.personId, a.amountPaise]) ?? []),
    [preview.allocations],
  );

  const update = (patch: Partial<ExpenseFormValues>, clear: (keyof ExpenseFormErrors)[]) => {
    setValues((current) => ({ ...current, ...patch }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of clear) {
        delete next[key];
      }
      return next;
    });
  };

  const toggleIn = (list: number[], id: number) =>
    list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

  const isLocked = (person: PersonSummary) =>
    person.isArchived && !existingPersonIds.has(person.id);

  const save = () => {
    const result = validateExpense(values);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setSaveError(null);
    void submit(() => onSave(result.value));
  };

  const payerStatus = payerStatusFor(values, preview);
  const splitStatus = splitStatusFor(values, preview);
  const hasErrors = Object.keys(errors).length > 0;
  const date = fromIsoDate(values.date);

  return (
    <FormLayout
      actions={
        <>
          {saveError ? <InlineNotice tone="danger" message={saveError} /> : null}
          {!saveError && hasErrors ? (
            <InlineNotice
              tone="danger"
              message="Some details need fixing. Check the highlighted sections."
            />
          ) : null}
          <Button label={submitLabel} icon="check" onPress={save} busy={busy} />
          <Button label="Cancel" variant="text" onPress={onCancel} disabled={busy} />
        </>
      }
    >
      <TextField
        label="Description"
        required
        value={values.description}
        onChangeText={(description) => update({ description }, ['description'])}
        error={errors.description}
        placeholder="e.g. Dinner, Taxi, Groceries"
        maxLength={EXPENSE_LIMITS.descriptionMaxLength}
        autoCapitalize="sentences"
        editable={!busy}
      />
      <TextField
        label="Amount (₹)"
        required
        value={values.amount}
        onChangeText={(amount) => update({ amount }, ['amount', 'payers', 'split'])}
        error={errors.amount}
        placeholder="0.00"
        hint={preview.totalPaise !== null ? formatRupees(preview.totalPaise) : 'Up to 2 decimals.'}
        keyboardType="decimal-pad"
        inputMode="decimal"
        maxLength={14}
        editable={!busy}
      />
      <DateField
        label="Date"
        value={date}
        onChange={(picked) => picked && update({ date: toIsoDate(picked) }, ['date'])}
        formatValue={(picked) => formatDate(toIsoDate(picked))}
        error={errors.date}
        clearable={false}
        disabled={busy}
      />

      <View style={[styles.section, { borderTopColor: colors.divider }]}>
        <View style={styles.sectionHeader}>
          <AppText accessibilityRole="header" variant="sectionTitle">
            Paid by
          </AppText>
          <AppText variant="caption" tone="secondary">
            Tick everyone who paid. With more than one payer, enter what each paid.
          </AppText>
        </View>
        {people.map((person) => {
          const checked = values.payerIds.includes(person.id);
          const multiple = values.payerIds.length > 1;
          return (
            <MemberAmountRow
              key={person.id}
              person={person}
              checked={checked}
              locked={isLocked(person)}
              lockedReason={isLocked(person) ? 'Archived' : undefined}
              disabled={busy}
              onToggle={() =>
                update({ payerIds: toggleIn(values.payerIds, person.id) }, [
                  'payers',
                  'payerAmounts',
                ])
              }
              result={
                checked && !multiple && preview.totalPaise !== null
                  ? `Paid ${formatRupees(preview.totalPaise)}`
                  : undefined
              }
              input={
                checked && multiple
                  ? {
                      value: values.payerAmounts[person.id] ?? '',
                      onChange: (text) =>
                        update({ payerAmounts: { ...values.payerAmounts, [person.id]: text } }, [
                          'payers',
                          'payerAmounts',
                        ]),
                      accessibilityLabel: `Amount ${person.isSelf ? 'you' : person.name} paid`,
                      prefix: '₹',
                      keyboard: 'decimal-pad',
                      placeholder: '0.00',
                      error: errors.payerAmounts?.[person.id],
                    }
                  : undefined
              }
            />
          );
        })}
        {errors.payers ? <InlineNotice tone="danger" message={errors.payers} /> : null}
        {!errors.payers && payerStatus ? (
          <InlineNotice tone={payerStatus.tone} message={payerStatus.text} />
        ) : null}
      </View>

      <View style={[styles.section, { borderTopColor: colors.divider }]}>
        <View style={styles.sectionHeader}>
          <AppText accessibilityRole="header" variant="sectionTitle">
            Split
          </AppText>
          <AppText variant="caption" tone="secondary">
            {SPLIT_HELP[values.splitMethod]}
          </AppText>
        </View>
        <SegmentedControl
          accessibilityLabel="Split method"
          segments={SPLIT_SEGMENTS}
          value={values.splitMethod}
          onChange={(splitMethod) =>
            // Values mean different things per method (₹, %, shares), so never carry them over.
            update({ splitMethod, splitValues: {} }, ['split', 'splitValues'])
          }
        />
        {people.map((person) => {
          const checked = values.participantIds.includes(person.id);
          const share = shareById.get(person.id);
          const name = person.isSelf ? 'you' : person.name;
          return (
            <MemberAmountRow
              key={person.id}
              person={person}
              checked={checked}
              locked={isLocked(person)}
              lockedReason={isLocked(person) ? 'Archived' : undefined}
              disabled={busy}
              onToggle={() =>
                update({ participantIds: toggleIn(values.participantIds, person.id) }, [
                  'split',
                  'splitValues',
                ])
              }
              result={checked && share !== undefined ? formatRupees(share) : undefined}
              input={
                checked && values.splitMethod !== 'equal'
                  ? splitInput(
                      values.splitMethod,
                      name,
                      values.splitValues[person.id] ?? '',
                      (text) =>
                        update({ splitValues: { ...values.splitValues, [person.id]: text } }, [
                          'split',
                          'splitValues',
                        ]),
                      errors.splitValues?.[person.id],
                    )
                  : undefined
              }
            />
          );
        })}
        {errors.split ? <InlineNotice tone="danger" message={errors.split} /> : null}
        {!errors.split && splitStatus ? (
          <InlineNotice tone={splitStatus.tone} message={splitStatus.text} />
        ) : null}
      </View>

      <TextField
        label="Notes"
        optional
        value={values.notes}
        onChangeText={(notes) => update({ notes }, ['notes'])}
        error={errors.notes}
        placeholder="Anything worth remembering"
        maxLength={EXPENSE_LIMITS.notesMaxLength}
        multiline
        editable={!busy}
      />
    </FormLayout>
  );
}

function splitInput(
  method: Exclude<SplitMethod, 'equal'>,
  name: string,
  value: string,
  onChange: (text: string) => void,
  error: string | undefined,
) {
  switch (method) {
    case 'exact':
      return {
        value,
        onChange,
        error,
        prefix: '₹',
        keyboard: 'decimal-pad' as const,
        placeholder: '0.00',
        accessibilityLabel: `Amount ${name} ${name === 'you' ? 'owe' : 'owes'}`,
      };
    case 'percent':
      return {
        value,
        onChange,
        error,
        suffix: '%',
        keyboard: 'decimal-pad' as const,
        placeholder: '0',
        accessibilityLabel: `Percentage for ${name}`,
      };
    case 'shares':
      return {
        value,
        onChange,
        error,
        suffix: 'shares',
        keyboard: 'number-pad' as const,
        placeholder: '1',
        accessibilityLabel: `Shares for ${name}`,
      };
  }
}

/** Live reconciliation for multiple payers. One payer always covers the total. */
function payerStatusFor(
  values: ExpenseFormValues,
  preview: ReturnType<typeof previewExpense>,
): Status | null {
  if (
    values.payerIds.length < 2 ||
    preview.totalPaise === null ||
    preview.payerDifference === null
  ) {
    return null;
  }
  if (preview.payerAmounts.length < values.payerIds.length) {
    return {
      tone: 'info',
      text: `Enter each payer's amount. Total ${formatRupees(preview.totalPaise)}.`,
    };
  }
  return preview.payerDifference === 0
    ? { tone: 'success', text: `Payments add up to ${formatRupees(preview.totalPaise)}.` }
    : { tone: 'danger', text: describeDifference(preview.payerDifference) + '.' };
}

/** Live reconciliation for the split. */
function splitStatusFor(
  values: ExpenseFormValues,
  preview: ReturnType<typeof previewExpense>,
): Status | null {
  if (preview.totalPaise === null) {
    return { tone: 'info', text: 'Enter the amount to see how it splits.' };
  }
  if (values.participantIds.length === 0) {
    return { tone: 'danger', text: 'Choose at least one person to split with.' };
  }
  if (values.splitMethod === 'exact' && preview.assignedPaise !== null) {
    const left = preview.totalPaise - preview.assignedPaise;
    return left === 0
      ? { tone: 'success', text: `All ${formatRupees(preview.totalPaise)} assigned.` }
      : {
          tone: left > 0 ? 'info' : 'danger',
          text: `${formatRupees(preview.assignedPaise)} of ${formatRupees(preview.totalPaise)} assigned · ${left > 0 ? `${formatRupees(left)} left` : `${formatRupees(-left)} too much`}.`,
        };
  }
  if (values.splitMethod === 'percent' && preview.assignedPercentBp !== null) {
    const left = FULL_PERCENT_BP - preview.assignedPercentBp;
    return left === 0
      ? { tone: 'success', text: 'Percentages add up to 100%.' }
      : {
          tone: left > 0 ? 'info' : 'danger',
          text: `${formatPercent(preview.assignedPercentBp)} of 100% assigned · ${left > 0 ? `${formatPercent(left)} left` : `${formatPercent(-left)} too much`}.`,
        };
  }
  if (preview.allocations) {
    return {
      tone: 'success',
      text: `Split between ${preview.allocations.length} ${preview.allocations.length === 1 ? 'person' : 'people'}. Shares add up to ${formatRupees(preview.totalPaise)}.`,
    };
  }
  return preview.splitProblem ? { tone: 'info', text: preview.splitProblem } : null;
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm, borderTopWidth: borderWidth.hairline, paddingTop: spacing.lg },
  sectionHeader: { gap: spacing.xxs, marginBottom: spacing.xs },
});
