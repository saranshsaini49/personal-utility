import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { borderWidth, spacing, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Avatar } from '@/shared/components/Avatar';
import { Button } from '@/shared/components/Button';
import { DateField } from '@/shared/components/DateField';
import { FormLayout } from '@/shared/components/FormLayout';
import { Icon } from '@/shared/components/Icon';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { ListRow } from '@/shared/components/ListRow';
import { TextField } from '@/shared/components/TextField';
import { confirmAction } from '@/shared/feedback';
import { useSubmission } from '@/shared/hooks/useSubmission';

import { previewSettlement, type PersonImpact } from '../../domain/balances';
import { formatDate, fromIsoDate, toIsoDate } from '../../domain/dates';
import { compareForDisplay, initials, type PersonSummary } from '../../domain/models/person';
import type { SettlementInput } from '../../domain/models/settlement';
import { formatRupees } from '../../domain/money';
import {
  parseSettlementAmount,
  SETTLEMENT_NOTES_MAX,
  validateSettlement,
  type SettlementFormErrors,
  type SettlementFormValues,
} from '../../domain/validation/settlementValidation';
import { netLabel, personLabel } from '../balanceLabels';
import { describeSharingError } from '../errors';

interface SettlementFormProps {
  initialValues: SettlementFormValues;
  /** Group members who can be picked; archived ones only if already on this settlement. */
  members: readonly PersonSummary[];
  existingPersonIds?: ReadonlySet<number>;
  /** Current nets (including this settlement when editing). */
  balances: readonly { personId: number; netPaise: number }[];
  /** The settlement being edited, removed from the "before" side of the preview. */
  editing?: { fromPersonId: number; toPersonId: number; amountPaise: number };
  onSave: (input: SettlementInput) => Promise<void>;
  onCancel: () => void;
  submitLabel: string;
}

function PersonPicker({
  label,
  people,
  value,
  disabledId,
  isLocked,
  onChange,
  error,
  busy,
}: {
  label: string;
  people: readonly PersonSummary[];
  value: number | null;
  disabledId: number | null;
  isLocked: (person: PersonSummary) => boolean;
  onChange: (id: number) => void;
  error?: string;
  busy: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.section} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <AppText accessibilityRole="header" variant="sectionTitle">
        {label}
      </AppText>
      <View style={[styles.list, { borderColor: colors.divider }]}>
        {people.map((person) => {
          const selected = value === person.id;
          const locked = isLocked(person);
          const isOther = disabledId === person.id;
          const note = locked
            ? 'Archived'
            : isOther
              ? 'Already chosen on the other side'
              : undefined;
          return (
            <ListRow
              key={person.id}
              title={person.isSelf ? `${person.name} (you)` : person.name}
              subtitle={note}
              leading={<Avatar initials={initials(person.name)} colorSeed={person.id} />}
              trailing={
                <Icon
                  name={selected ? 'radiobox-marked' : 'radiobox-blank'}
                  size="lg"
                  color={locked || isOther ? 'onDisabled' : selected ? 'primary' : 'textMuted'}
                />
              }
              onPress={() => onChange(person.id)}
              disabled={busy || locked || isOther}
              accessibilityRole="radio"
              accessibilityLabel={[personLabel(person), note].filter(Boolean).join(', ')}
              checked={selected}
            />
          );
        })}
      </View>
      {error ? <InlineNotice tone="danger" message={error} /> : null}
    </View>
  );
}

/** Plain-language effect of the payment on one person. */
function impactSentence(person: PersonSummary, impact: PersonImpact): string {
  const name = personLabel(person);
  const before = netLabel(impact.beforePaise, person.isSelf).text;
  const after = netLabel(impact.afterPaise, person.isSelf).text;
  return `${name}: ${before} → ${after}`;
}

/**
 * Explains outcomes that are valid but easy to misread. A payment always raises the payer's net
 * and lowers the recipient's by the same amount, so these are the only two surprises.
 */
export function settlementWarnings(
  payer: PersonSummary,
  recipient: PersonSummary,
  payerImpact: PersonImpact,
  recipientImpact: PersonImpact,
): string[] {
  const notes: string[] = [];
  const payerName = personLabel(payer);
  const recipientName = personLabel(recipient);
  if (payerImpact.afterPaise > 0) {
    const credit = formatRupees(payerImpact.afterPaise);
    notes.push(
      payerImpact.beforePaise < 0
        ? `This is more than ${payerName} ${payer.isSelf ? 'owe' : 'owes'}. The extra ${credit} becomes a credit: the group will owe ${payer.isSelf ? 'you' : payerName} ${credit}.`
        : `${payerName} ${payer.isSelf ? "don't" : "doesn't"} owe anything right now, so the group will owe ${payer.isSelf ? 'you' : payerName} ${credit} after this.`,
    );
  }
  if (recipientImpact.afterPaise < 0) {
    const debt = formatRupees(-recipientImpact.afterPaise);
    notes.push(
      recipientImpact.beforePaise > 0
        ? `This is more than ${recipientName} ${recipient.isSelf ? 'are' : 'is'} owed. ${recipientName} will then owe ${debt} to the group.`
        : `${recipientName} ${recipient.isSelf ? "aren't" : "isn't"} owed anything right now, so ${recipient.isSelf ? 'you' : recipientName} will owe ${debt} after this.`,
    );
  }
  return notes;
}

/** Shared Record/Edit payment form with a live balance preview and confirmation. */
export function SettlementForm({
  initialValues,
  members,
  existingPersonIds = new Set(),
  balances,
  editing,
  onSave,
  onCancel,
  submitLabel,
}: SettlementFormProps) {
  const { colors } = useTheme();
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<SettlementFormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const onError = useCallback(
    (error: unknown) => setSaveError(describeSharingError('save settlement', error)),
    [],
  );
  const { busy, submit } = useSubmission({ onError });

  const people = useMemo(() => [...members].sort(compareForDisplay), [members]);
  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const isLocked = (person: PersonSummary) =>
    person.isArchived && !existingPersonIds.has(person.id);

  const update = (patch: Partial<SettlementFormValues>, clear: (keyof SettlementFormErrors)[]) => {
    setValues((current) => ({ ...current, ...patch }));
    setErrors((current) => {
      const next = { ...current };
      clear.forEach((key) => delete next[key]);
      return next;
    });
  };

  const amount = parseSettlementAmount(values.amount);
  const payer = values.fromPersonId !== null ? byId.get(values.fromPersonId) : undefined;
  const recipient = values.toPersonId !== null ? byId.get(values.toPersonId) : undefined;
  const preview =
    payer && recipient && payer.id !== recipient.id && amount !== null
      ? previewSettlement(
          balances,
          { fromPersonId: payer.id, toPersonId: recipient.id, amountPaise: amount },
          editing,
        )
      : null;
  const notes =
    preview && payer && recipient
      ? settlementWarnings(payer, recipient, preview.payer, preview.recipient)
      : [];

  const save = () => {
    const result = validateSettlement(values);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    const from = byId.get(result.value.fromPersonId)!;
    const to = byId.get(result.value.toPersonId)!;
    setSaveError(null);
    confirmAction({
      title: editing ? 'Save this payment?' : 'Record this payment?',
      message: [
        `${personLabel(from)} paid ${personLabel(to)} ${formatRupees(result.value.amountPaise)} on ${formatDate(result.value.date)}.`,
        ...notes,
      ].join('\n\n'),
      confirmLabel: editing ? 'Save' : 'Record',
      onConfirm: () => void submit(() => onSave(result.value)),
    });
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
      <PersonPicker
        label="Paid by"
        people={people}
        value={values.fromPersonId}
        disabledId={values.toPersonId}
        isLocked={isLocked}
        onChange={(fromPersonId) => update({ fromPersonId }, ['from', 'to'])}
        error={errors.from}
        busy={busy}
      />
      <PersonPicker
        label="Paid to"
        people={people}
        value={values.toPersonId}
        disabledId={values.fromPersonId}
        isLocked={isLocked}
        onChange={(toPersonId) => update({ toPersonId }, ['to'])}
        error={errors.to}
        busy={busy}
      />

      <TextField
        label="Amount (₹)"
        required
        value={values.amount}
        onChangeText={(text) => update({ amount: text }, ['amount'])}
        error={errors.amount}
        placeholder="0.00"
        hint={amount !== null ? formatRupees(amount) : 'Any amount: a full or partial payment.'}
        keyboardType="decimal-pad"
        inputMode="decimal"
        maxLength={14}
        editable={!busy}
      />
      <DateField
        label="Payment date"
        value={fromIsoDate(values.date)}
        onChange={(picked) => picked && update({ date: toIsoDate(picked) }, ['date'])}
        formatValue={(picked) => formatDate(toIsoDate(picked))}
        error={errors.date}
        clearable={false}
        disabled={busy}
      />

      {preview && payer && recipient ? (
        <View style={[styles.section, styles.preview, { borderTopColor: colors.divider }]}>
          <AppText accessibilityRole="header" variant="sectionTitle">
            After this payment
          </AppText>
          <View accessibilityLiveRegion="polite" style={styles.lines}>
            <AppText variant="bodySmall">{impactSentence(payer, preview.payer)}</AppText>
            <AppText variant="bodySmall">{impactSentence(recipient, preview.recipient)}</AppText>
          </View>
          {notes.map((note) => (
            <InlineNotice key={note} message={note} />
          ))}
          {notes.length === 0 &&
          preview.payer.change === 'settles' &&
          preview.recipient.change === 'settles' ? (
            <InlineNotice tone="success" message="This settles both of them exactly." />
          ) : null}
        </View>
      ) : null}

      <TextField
        label="Notes"
        optional
        value={values.notes}
        onChangeText={(text) => update({ notes: text }, ['notes'])}
        error={errors.notes}
        placeholder="e.g. UPI, cash"
        maxLength={SETTLEMENT_NOTES_MAX}
        multiline
        editable={!busy}
      />
    </FormLayout>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  list: { borderTopWidth: borderWidth.hairline, borderBottomWidth: borderWidth.hairline },
  preview: { borderTopWidth: borderWidth.hairline, paddingTop: spacing.lg },
  lines: { gap: spacing.xs },
});
