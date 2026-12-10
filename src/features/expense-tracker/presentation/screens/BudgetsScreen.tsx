import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { layout, spacing } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Card } from '@/shared/components/Card';
import { FloatingActionButton } from '@/shared/components/FloatingActionButton';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { LoadingView } from '@/shared/components/LoadingView';
import { MessageView } from '@/shared/components/MessageView';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { formatRupees } from '@/shared/money';

import { currentMonth, formatMonth, type YearMonth } from '../../domain/months';
import { BudgetRow } from '../components/BudgetRow';
import { BudgetTotals } from '../components/BudgetTotals';
import { MonthSelector } from '../components/MonthSelector';
import { TRACKER_MESSAGES } from '../errors';
import { useMonthBudgets } from '../hooks/useTrackerQueries';
import { trackerRoutes } from '../routes';
import { coverageNote } from '../trackerLabels';

export function BudgetsScreen({ initialMonth }: { initialMonth?: YearMonth | null }) {
  const router = useRouter();
  const [month, setMonth] = useState<YearMonth>(() => initialMonth ?? currentMonth());
  const { state, retry } = useMonthBudgets(month);

  const open = useCallback((id: number) => router.push(trackerRoutes.budget(id)), [router]);
  const create = () => router.push(trackerRoutes.newBudget(month));
  const overview = state.status === 'ready' ? state.data : null;

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <FlatList
        data={overview?.lines ?? []}
        keyExtractor={(line) => String(line.id)}
        contentContainerStyle={styles.content}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <MonthSelector month={month} onChange={setMonth} />
            {overview && overview.lines.length > 0 ? (
              <>
                <Card style={styles.totals}>
                  <AppText variant="caption" tone="muted">
                    Budgeted {formatRupees(overview.budgetedPaise)} across {overview.lines.length}{' '}
                    {overview.lines.length === 1 ? 'category' : 'categories'}
                  </AppText>
                  <BudgetTotals overview={overview} />
                </Card>
                <InlineNotice message={coverageNote(overview)} />
              </>
            ) : null}
          </View>
        }
        renderItem={({ item }) => <BudgetRow line={item} onPress={open} />}
        ListEmptyComponent={
          state.status === 'loading' ? (
            <LoadingView label="Loading budgets" />
          ) : state.status === 'error' ? (
            <MessageView
              icon="alert-circle-outline"
              tone="danger"
              title="Something went wrong"
              message={TRACKER_MESSAGES.loadBudgets}
              actionLabel="Try again"
              actionIcon="refresh"
              onAction={retry}
            />
          ) : (
            <MessageView
              icon="wallet-outline"
              title={`No budgets for ${formatMonth(month)}`}
              message="Set a monthly limit for a category to see how much is left. Each month's budgets are set separately."
              actionLabel="Set a budget"
              actionIcon="plus"
              onAction={create}
            />
          )
        }
      />
      {overview && overview.lines.length > 0 ? (
        <FloatingActionButton label="Add budget" icon="plus" onPress={create} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: layout.fabClearance,
    flexGrow: 1,
  },
  header: { gap: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg },
  totals: { gap: spacing.md },
  separator: { height: spacing.md },
});
