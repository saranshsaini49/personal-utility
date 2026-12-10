import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { borderWidth, layout, spacing, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Button } from '@/shared/components/Button';
import { Card } from '@/shared/components/Card';
import { Icon } from '@/shared/components/Icon';
import { ListRow } from '@/shared/components/ListRow';
import { LoadingView } from '@/shared/components/LoadingView';
import { MessageView } from '@/shared/components/MessageView';
import { ProgressBar } from '@/shared/components/ProgressBar';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { formatRupees } from '@/shared/money';

import { FULL_BP, type BudgetOverview } from '../../domain/budgets';
import type { TransactionSummary } from '../../domain/models/transaction';
import { currentMonth, formatMonth, monthName, type YearMonth } from '../../domain/months';
import type { CategoryShare, MonthSummary } from '../../domain/summary';
import { BudgetTotals } from '../components/BudgetTotals';
import { MonthSelector } from '../components/MonthSelector';
import { TransactionRow } from '../components/TransactionRow';
import { TRACKER_MESSAGES } from '../errors';
import { useMonthOverview } from '../hooks/useTrackerQueries';
import { trackerRoutes } from '../routes';
import { balanceAmount, coverageNote, percentLabel, remainingLabel } from '../trackerLabels';

/** How many spending categories the dashboard lists. */
const TOP_CATEGORIES = 5;

export function TrackerDashboardScreen() {
  const router = useRouter();
  const [month, setMonth] = useState<YearMonth>(() => currentMonth());
  const { state, retry } = useMonthOverview(month);

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <MonthSelector month={month} onChange={setMonth} />
        <View style={styles.actions}>
          <View style={styles.action}>
            <Button
              label="Add expense"
              icon="minus"
              onPress={() => router.push(trackerRoutes.newTransaction('expense'))}
            />
          </View>
          <View style={styles.action}>
            <Button
              label="Add income"
              icon="plus"
              variant="outline"
              onPress={() => router.push(trackerRoutes.newTransaction('income'))}
            />
          </View>
        </View>

        {state.status === 'loading' ? <LoadingView label="Loading this month" /> : null}
        {state.status === 'error' ? (
          <MessageView
            icon="alert-circle-outline"
            tone="danger"
            title="Something went wrong"
            message={TRACKER_MESSAGES.loadOverview}
            actionLabel="Try again"
            actionIcon="refresh"
            onAction={retry}
          />
        ) : null}
        {state.status === 'ready' ? (
          <>
            <SummaryCard summary={state.data.summary} />
            <BudgetsSection month={month} overview={state.data.budgets} />
            {state.data.summary.expenseByCategory.length > 0 ? (
              <SpendingSection shares={state.data.summary.expenseByCategory} />
            ) : null}
            <RecentSection month={month} recent={state.data.recent.items} />
          </>
        ) : null}

        <Card style={styles.links}>
          <ListRow
            title="All transactions"
            subtitle="Search and filter your history"
            leading={<Icon name="format-list-bulleted" size="lg" color="primary" />}
            trailing={<Icon name="chevron-right" size="lg" color="textMuted" />}
            onPress={() => router.push(trackerRoutes.history())}
          />
          <ListRow
            title="Categories"
            subtitle="Add, rename or archive categories"
            leading={<Icon name="shape-outline" size="lg" color="primary" />}
            trailing={<Icon name="chevron-right" size="lg" color="textMuted" />}
            onPress={() => router.push(trackerRoutes.categories)}
          />
        </Card>
      </ScrollView>
    </Screen>
  );
}

function Figure({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'success' | 'primary';
}) {
  return (
    <View style={styles.figure} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
      <AppText
        variant="cardTitle"
        tone={tone}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={styles.tabular}
      >
        {value}
      </AppText>
    </View>
  );
}

function SummaryCard({ summary }: { summary: MonthSummary }) {
  const { colors } = useTheme();
  const net = summary.netPaise;
  return (
    <Card style={styles.summary}>
      <View accessible accessibilityLabel={`Net balance: ${balanceAmount(net)}`}>
        <AppText variant="caption" tone="muted">
          Net balance
        </AppText>
        <AppText
          variant="metric"
          tone={net < 0 ? 'danger' : net > 0 ? 'success' : 'primary'}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={styles.tabular}
        >
          {balanceAmount(net)}
        </AppText>
      </View>
      <View style={[styles.figures, { borderTopColor: colors.divider }]}>
        <Figure label="Income" value={formatRupees(summary.incomePaise)} tone="success" />
        <Figure label="Expenses" value={formatRupees(summary.expensePaise)} tone="primary" />
      </View>
    </Card>
  );
}

function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionHeader}>
      <AppText accessibilityRole="header" variant="sectionTitle" style={styles.flex}>
        {title}
      </AppText>
      {actionLabel && onAction ? (
        <Button label={actionLabel} variant="text" onPress={onAction} />
      ) : null}
    </View>
  );
}

function BudgetsSection({ month, overview }: { month: YearMonth; overview: BudgetOverview }) {
  const router = useRouter();
  const open = () => router.push(trackerRoutes.budgets(month));

  if (overview.lines.length === 0) {
    return (
      <View style={styles.section}>
        <SectionHeader title="Budgets" />
        <Card style={styles.emptyCard}>
          <AppText variant="bodySmall" tone="secondary">
            No budgets for {formatMonth(month)}. Set a monthly limit for the categories you want to
            keep an eye on.
          </AppText>
          <View style={styles.emptyAction}>
            <Button
              label="Set a budget"
              icon="plus"
              variant="secondary"
              onPress={() => router.push(trackerRoutes.newBudget(month))}
            />
          </View>
        </Card>
      </View>
    );
  }

  return (
    <View style={styles.section}>
      <SectionHeader title="Budgets" actionLabel="See budgets" onAction={open} />
      <Card
        onPress={open}
        accessibilityLabel={`Budgets: ${formatRupees(overview.total.spentPaise)} of ${formatRupees(overview.total.budgetPaise)} spent, ${percentLabel(overview.total.usedBp)}, ${remainingLabel(overview.total)}. ${coverageNote(overview)}`}
        accessibilityHint="Opens budgets"
        style={styles.budgetCard}
      >
        <BudgetTotals overview={overview} />
        <AppText variant="caption" tone="muted">
          {coverageNote(overview)}
        </AppText>
      </Card>
    </View>
  );
}

function SpendingSection({ shares }: { shares: CategoryShare[] }) {
  return (
    <View style={styles.section}>
      <SectionHeader title="Spending by category" />
      <Card style={styles.spending}>
        {shares.slice(0, TOP_CATEGORIES).map((share) => (
          <View
            key={share.category.id}
            style={styles.share}
            accessible
            accessibilityLabel={`${share.category.name}: ${formatRupees(share.totalPaise)}, ${percentLabel(share.shareBp)} of expenses`}
          >
            <View style={styles.shareRow}>
              <AppText variant="bodySmall" numberOfLines={1} style={styles.flex}>
                {share.category.name}
              </AppText>
              <AppText variant="label" style={styles.tabular}>
                {formatRupees(share.totalPaise)}
              </AppText>
            </View>
            <ProgressBar
              value={share.shareBp / FULL_BP}
              accessibilityLabel={`${percentLabel(share.shareBp)} of expenses`}
            />
          </View>
        ))}
        {shares.length > TOP_CATEGORIES ? (
          <AppText variant="caption" tone="muted">
            And {shares.length - TOP_CATEGORIES} more{' '}
            {shares.length - TOP_CATEGORIES === 1 ? 'category' : 'categories'}.
          </AppText>
        ) : null}
      </Card>
    </View>
  );
}

function RecentSection({ month, recent }: { month: YearMonth; recent: TransactionSummary[] }) {
  const router = useRouter();
  const { colors } = useTheme();
  const open = useCallback((id: number) => router.push(trackerRoutes.transaction(id)), [router]);

  return (
    <View style={styles.section}>
      <SectionHeader
        title="Recent transactions"
        actionLabel={recent.length > 0 ? 'See all' : undefined}
        onAction={() => router.push(trackerRoutes.history({ month }))}
      />
      {recent.length === 0 ? (
        <Card style={styles.emptyCard}>
          <AppText variant="bodySmall" tone="secondary">
            Nothing recorded in {monthName(month)} yet. Add an expense or income and your totals,
            budgets and history will update here.
          </AppText>
          <View style={styles.emptyAction}>
            <Button
              label="Add your first expense"
              icon="plus"
              variant="secondary"
              onPress={() => router.push(trackerRoutes.newTransaction('expense'))}
            />
          </View>
        </Card>
      ) : (
        <Card style={styles.list}>
          {recent.map((transaction, index) => (
            <View
              key={transaction.id}
              style={
                index > 0 && {
                  borderTopWidth: borderWidth.hairline,
                  borderTopColor: colors.divider,
                }
              }
            >
              <TransactionRow transaction={transaction} onPress={open} />
            </View>
          ))}
        </Card>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxxl,
    gap: layout.sectionGap,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  // Side by side on typical phones; stacked on narrow screens so labels never clip.
  action: { flexGrow: 1, flexBasis: 0, minWidth: 160 },
  summary: { gap: spacing.lg },
  figures: {
    flexDirection: 'row',
    gap: spacing.lg,
    borderTopWidth: borderWidth.hairline,
    paddingTop: spacing.lg,
  },
  figure: { flex: 1, gap: spacing.xxs },
  section: { gap: spacing.md },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: spacing.huge,
  },
  flex: { flex: 1 },
  emptyCard: { gap: spacing.md },
  budgetCard: { gap: spacing.md },
  emptyAction: { alignSelf: 'stretch' },
  spending: { gap: spacing.lg },
  share: { gap: spacing.sm },
  shareRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.md },
  list: { paddingVertical: spacing.xs },
  links: { paddingVertical: spacing.xs },
  tabular: { fontVariant: ['tabular-nums'] },
});
