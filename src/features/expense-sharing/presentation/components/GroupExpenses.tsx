import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { borderWidth, radius, spacing, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Button } from '@/shared/components/Button';
import { Card } from '@/shared/components/Card';
import { Icon } from '@/shared/components/Icon';
import { ListRow } from '@/shared/components/ListRow';
import { LoadingView } from '@/shared/components/LoadingView';
import { MessageView } from '@/shared/components/MessageView';

import { formatRupees, sumPaise } from '../../domain/money';
import { netLabel } from '../balanceLabels';
import { SHARING_MESSAGES } from '../errors';
import { useGroupBalances, useGroupExpenses } from '../hooks/useSharingQueries';
import { sharingRoutes } from '../routes';

import { ExpenseListItem } from './ExpenseListItem';

/** The group's expense history, newest first, with an Add action for editable groups. */
export function GroupExpenses({ groupId, editable }: { groupId: number; editable: boolean }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { state, retry } = useGroupExpenses(groupId);
  const balances = useGroupBalances(groupId);
  const hasActivity =
    balances.state.status === 'ready' &&
    balances.state.data !== null &&
    balances.state.data.expenseCount + balances.state.data.settlementCount > 0;
  const selfBalance =
    balances.state.status === 'ready'
      ? balances.state.data?.balances.find((b) => b.person.isSelf)
      : undefined;
  const yourNet = selfBalance ? netLabel(selfBalance.netPaise, true) : null;
  const open = useCallback((id: number) => router.push(sharingRoutes.expense(id)), [router]);
  const add = () => router.push(sharingRoutes.newExpense(groupId));

  const list = state.status === 'ready' ? state.data : null;
  const total = list ? sumPaise(list.map((expense) => expense.amountPaise)) : 0;

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View>
          <AppText accessibilityRole="header" variant="sectionTitle">
            Expenses
          </AppText>
          {list && list.length > 0 ? (
            <AppText variant="caption" tone="muted">
              {list.length} {list.length === 1 ? 'expense' : 'expenses'} · {formatRupees(total)} in
              total
            </AppText>
          ) : null}
        </View>
      </View>

      {hasActivity ? (
        <Card style={styles.list}>
          <ListRow
            title="Balances and suggested payments"
            subtitle={
              yourNet
                ? yourNet.text === 'Settled up'
                  ? 'You are settled up'
                  : yourNet.text
                : 'Who owes whom'
            }
            leading={<Icon name="scale-balance" size="lg" color="primary" />}
            trailing={<Icon name="chevron-right" size="lg" color="textMuted" />}
            onPress={() => router.push(sharingRoutes.balances(groupId))}
            accessibilityHint="Opens group balances"
          />
        </Card>
      ) : null}

      {editable ? <Button label="Add expense" icon="plus" onPress={add} /> : null}

      {state.status === 'loading' ? <LoadingView label="Loading expenses" /> : null}
      {state.status === 'error' ? (
        <MessageView
          icon="alert-circle-outline"
          tone="danger"
          title="Something went wrong"
          message={SHARING_MESSAGES.loadExpenses}
          actionLabel="Try again"
          actionIcon="refresh"
          onAction={retry}
        />
      ) : null}
      {list && list.length === 0 ? (
        <View style={[styles.empty, { backgroundColor: colors.surfaceMuted }]}>
          <Icon name="receipt-text-outline" size="lg" color="textMuted" />
          <AppText variant="bodySmall" tone="secondary" style={styles.emptyText}>
            {editable
              ? 'No expenses yet. Add the first one to record who paid and how it is split.'
              : 'This group has no expenses.'}
          </AppText>
        </View>
      ) : null}
      {list && list.length > 0 ? (
        <Card style={styles.list}>
          {list.map((expense, index) => (
            <View
              key={expense.id}
              style={
                index > 0 && {
                  borderTopWidth: borderWidth.hairline,
                  borderTopColor: colors.divider,
                }
              }
            >
              <ExpenseListItem expense={expense} onPress={open} />
            </View>
          ))}
        </Card>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  list: { paddingVertical: spacing.xs },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
  },
  emptyText: { flex: 1 },
});
