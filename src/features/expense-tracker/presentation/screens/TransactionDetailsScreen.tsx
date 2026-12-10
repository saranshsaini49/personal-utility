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
import { formatDate } from '@/shared/dates';
import { confirmDestructive, notify } from '@/shared/feedback';
import { formatRupees } from '@/shared/money';

import { useTrackerRepositories } from '../../data/useTrackerRepositories';
import type { TransactionDetails } from '../../domain/models/transaction';
import { describeTrackerError, TRACKER_MESSAGES } from '../errors';
import { useTransaction } from '../hooks/useTrackerQueries';
import { trackerRoutes } from '../routes';
import { signedAmount, TYPE_LABEL } from '../trackerLabels';

export function TransactionDetailsScreen({ transactionId }: { transactionId: number | null }) {
  const router = useRouter();
  const { state, retry } = useTransaction(transactionId);

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <RequestGate
        state={state}
        onRetry={retry}
        loadingLabel="Loading transaction"
        errorMessage={TRACKER_MESSAGES.loadTransaction}
        notFound={{
          icon: 'receipt-text-remove-outline',
          title: 'Transaction not found',
          message: TRACKER_MESSAGES.missingTransaction,
          actionLabel: 'Back to Expense Tracker',
          onAction: () => router.dismissTo(trackerRoutes.home),
        }}
      >
        {(transaction) => <TransactionDetailsView transaction={transaction} />}
      </RequestGate>
    </Screen>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detail} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
      <AppText variant="body" selectable>
        {value}
      </AppText>
    </View>
  );
}

function TransactionDetailsView({ transaction }: { transaction: TransactionDetails }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { transactions } = useTrackerRepositories();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const typeLabel = TYPE_LABEL[transaction.type];

  const remove = async () => {
    setDeleting(true);
    setError(null);
    try {
      await transactions.remove(transaction.id);
      notify(`${typeLabel} deleted`);
      router.back();
    } catch (reason) {
      setDeleting(false);
      setError(describeTrackerError('delete transaction', reason, TRACKER_MESSAGES.delete));
    }
  };

  const confirmDelete = () =>
    confirmDestructive({
      title: `Delete this ${typeLabel.toLowerCase()}?`,
      message: `"${transaction.title}" (${formatRupees(transaction.amountPaise)}) will be removed from your history, totals and budgets. This cannot be undone.`,
      confirmLabel: 'Delete',
      onConfirm: () => void remove(),
    });

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.heading}>
        <Badge
          label={typeLabel}
          tone={transaction.type === 'income' ? 'success' : 'neutral'}
          icon={transaction.type === 'income' ? 'arrow-bottom-left' : 'arrow-top-right'}
        />
        <AppText
          variant="metric"
          tone={transaction.type === 'income' ? 'success' : 'primary'}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={styles.tabular}
          accessibilityLabel={`${typeLabel} of ${formatRupees(transaction.amountPaise)}`}
        >
          {signedAmount(transaction.type, transaction.amountPaise)}
        </AppText>
        <AppText accessibilityRole="header" variant="screenTitle" selectable>
          {transaction.title}
        </AppText>
      </View>

      <Card style={styles.details}>
        <View style={styles.categoryRow}>
          <Detail label="Category" value={transaction.category.name} />
          {transaction.category.isArchived ? (
            <Badge label="Archived" icon="archive-outline" />
          ) : null}
        </View>
        <Detail label="Date" value={formatDate(transaction.date)} />
        {transaction.notes ? <Detail label="Notes" value={transaction.notes} /> : null}
      </Card>

      <View style={[styles.manage, { borderTopColor: colors.divider }]}>
        {error ? <InlineNotice tone="danger" message={error} /> : null}
        <Button
          label={`Edit ${typeLabel.toLowerCase()}`}
          variant="outline"
          icon="pencil-outline"
          onPress={() => router.push(trackerRoutes.editTransaction(transaction.id))}
          disabled={deleting}
        />
        <Button
          label={`Delete ${typeLabel.toLowerCase()}`}
          variant="destructive"
          icon="trash-can-outline"
          onPress={confirmDelete}
          busy={deleting}
          accessibilityHint="Asks for confirmation before deleting"
        />
      </View>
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
  heading: { gap: spacing.sm },
  details: { gap: spacing.lg },
  detail: { flex: 1, gap: spacing.xxs },
  categoryRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  manage: { gap: spacing.sm, borderTopWidth: borderWidth.hairline, paddingTop: spacing.xl },
  tabular: { fontVariant: ['tabular-nums'] },
});
