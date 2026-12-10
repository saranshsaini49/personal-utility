import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { borderWidth, layout, spacing, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Badge } from '@/shared/components/Badge';
import { Button } from '@/shared/components/Button';
import { Card } from '@/shared/components/Card';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { RequestGate } from '@/shared/components/RequestGate';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { confirmDestructive, notify } from '@/shared/feedback';

import { useSharingRepositories } from '../../data/useSharingRepositories';
import { formatDate } from '../../domain/dates';
import { isSharingError } from '../../domain/errors';
import type { ExpenseDetails } from '../../domain/models/expense';
import { formatPercent, formatRupees } from '../../domain/money';
import { SPLIT_METHOD_LABELS, type SplitMethod } from '../../domain/split';
import { PersonRow } from '../components/PersonRow';
import { describeSharingError, SHARING_MESSAGES } from '../errors';
import { useExpense } from '../hooks/useSharingQueries';
import { sharingRoutes } from '../routes';

/** What the person entered, shown next to their share: "40%", "2 shares", "₹300.00". */
function splitValueLabel(method: SplitMethod, value: number | null): string | undefined {
  if (value === null) {
    return undefined;
  }
  switch (method) {
    case 'percent':
      return formatPercent(value);
    case 'shares':
      return value === 1 ? '1 share' : `${value} shares`;
    case 'exact':
    case 'equal':
      return undefined;
  }
}

export function ExpenseDetailsScreen({ expenseId }: { expenseId: number | null }) {
  const router = useRouter();
  const { state, retry } = useExpense(expenseId);

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <RequestGate
        state={state}
        onRetry={retry}
        loadingLabel="Loading expense"
        errorMessage={SHARING_MESSAGES.loadExpense}
        notFound={{
          icon: 'receipt-text-remove-outline',
          title: 'Expense not found',
          message: SHARING_MESSAGES.missingExpense,
          actionLabel: 'Back',
          onAction: router.back,
        }}
      >
        {(expense) => <ExpenseDetailsView expense={expense} />}
      </RequestGate>
    </Screen>
  );
}

function AmountList({
  rows,
}: {
  rows: {
    key: number;
    person: ExpenseDetails['payers'][number]['person'];
    amount: string;
    note?: string;
  }[];
}) {
  const { colors } = useTheme();
  return (
    <Card style={styles.list}>
      {rows.map((row, index) => (
        <View
          key={row.key}
          style={
            index > 0 && { borderTopWidth: borderWidth.hairline, borderTopColor: colors.divider }
          }
        >
          <PersonRow
            person={row.person}
            subtitle={row.note}
            trailing={
              <AppText variant="cardTitle" style={styles.tabular}>
                {row.amount}
              </AppText>
            }
          />
        </View>
      ))}
    </Card>
  );
}

function ExpenseDetailsView({ expense }: { expense: ExpenseDetails }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { expenses } = useSharingRepositories();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editable = !expense.group.isArchived;

  const deleteExpense = async () => {
    setDeleting(true);
    setError(null);
    try {
      await expenses.remove(expense.id);
      notify('Expense deleted');
      router.back();
    } catch (reason) {
      setDeleting(false);
      const message = describeSharingError('delete expense', reason);
      setError(isSharingError(reason) ? message : SHARING_MESSAGES.deleteExpense);
    }
  };

  const confirmDelete = () =>
    confirmDestructive({
      title: 'Delete this expense?',
      message: `"${expense.description}" (${formatRupees(expense.amountPaise)}) and how it was split will be removed. This cannot be undone.`,
      confirmLabel: 'Delete',
      onConfirm: () => void deleteExpense(),
    });

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.heading}>
        <AppText variant="metric" style={styles.tabular}>
          {formatRupees(expense.amountPaise)}
        </AppText>
        <AppText accessibilityRole="header" variant="screenTitle">
          {expense.description}
        </AppText>
        <View style={styles.meta}>
          <AppText variant="bodySmall" tone="secondary">
            {formatDate(expense.date)} · {expense.group.name}
          </AppText>
          {!editable ? <Badge label="Archived group" icon="archive-outline" /> : null}
        </View>
      </View>

      <View style={styles.section}>
        <AppText accessibilityRole="header" variant="sectionTitle">
          Paid by
        </AppText>
        <AmountList
          rows={expense.payers.map((payer) => ({
            key: payer.person.id,
            person: payer.person,
            amount: formatRupees(payer.amountPaise),
          }))}
        />
      </View>

      <View style={styles.section}>
        <View>
          <AppText accessibilityRole="header" variant="sectionTitle">
            Split
          </AppText>
          <AppText variant="caption" tone="muted">
            {SPLIT_METHOD_LABELS[expense.splitMethod]} between {expense.participants.length}{' '}
            {expense.participants.length === 1 ? 'person' : 'people'}
          </AppText>
        </View>
        <AmountList
          rows={expense.participants.map((participant) => ({
            key: participant.person.id,
            person: participant.person,
            amount: formatRupees(participant.amountPaise),
            note: splitValueLabel(expense.splitMethod, participant.splitValue),
          }))}
        />
      </View>

      {expense.notes ? (
        <View style={styles.section}>
          <AppText accessibilityRole="header" variant="sectionTitle">
            Notes
          </AppText>
          <AppText variant="body" selectable>
            {expense.notes}
          </AppText>
        </View>
      ) : null}

      {editable ? (
        <View style={[styles.manage, { borderTopColor: colors.divider }]}>
          {error ? <InlineNotice tone="danger" message={error} /> : null}
          <Button
            label="Edit expense"
            variant="outline"
            icon="pencil-outline"
            onPress={() => router.push(sharingRoutes.editExpense(expense.id))}
            disabled={deleting}
          />
          <Button
            label="Delete expense"
            variant="destructive"
            icon="trash-can-outline"
            onPress={confirmDelete}
            busy={deleting}
            accessibilityHint="Asks for confirmation before deleting"
          />
        </View>
      ) : (
        <InlineNotice message="This group is archived, so its expenses are read-only." />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxxl,
    gap: layout.sectionGap,
  },
  heading: { gap: spacing.xs },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md },
  section: { gap: spacing.md },
  list: { paddingVertical: spacing.xs },
  manage: { gap: spacing.sm, borderTopWidth: borderWidth.hairline, paddingTop: spacing.xl },
  tabular: { fontVariant: ['tabular-nums'] },
});
