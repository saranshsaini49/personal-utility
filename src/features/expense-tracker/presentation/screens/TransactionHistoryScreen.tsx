import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { borderWidth, layout, spacing, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Button } from '@/shared/components/Button';
import { Card } from '@/shared/components/Card';
import { DateField } from '@/shared/components/DateField';
import { FloatingActionButton } from '@/shared/components/FloatingActionButton';
import { LoadingView } from '@/shared/components/LoadingView';
import { MessageView } from '@/shared/components/MessageView';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { SearchField } from '@/shared/components/SearchField';
import { SegmentedControl } from '@/shared/components/SegmentedControl';
import { formatDate, fromIsoDate, toIsoDate } from '@/shared/dates';

import { compareCategories, type TransactionType } from '../../domain/models/category';
import { currentMonth, type YearMonth } from '../../domain/months';
import { CategoryPicker } from '../components/CategoryPicker';
import { MonthSelector } from '../components/MonthSelector';
import { TransactionRow } from '../components/TransactionRow';
import { TRACKER_MESSAGES } from '../errors';
import {
  activeFilterCount,
  hasAnyFilter,
  NO_FILTERS,
  toTransactionFilters,
  type HistoryFilterState,
  type HistoryPeriod,
} from '../historyFilters';
import { useCategories, useTransactionHistory } from '../hooks/useTrackerQueries';
import { trackerRoutes } from '../routes';

/** Rows read per step. Scrolling near the end reads the next step. */
export const HISTORY_PAGE_SIZE = 50;

const TYPE_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'expense', label: 'Expenses' },
  { value: 'income', label: 'Income' },
] as const satisfies readonly { value: TransactionType | 'all'; label: string }[];

const PERIODS = [
  { value: 'all', label: 'Any time' },
  { value: 'month', label: 'Month' },
  { value: 'range', label: 'Dates' },
] as const satisfies readonly { value: HistoryPeriod['kind']; label: string }[];

interface HistoryProps {
  initialMonth?: YearMonth | null;
  initialType?: TransactionType | null;
  initialCategoryId?: number | null;
}

const formatPicked = (date: Date) => formatDate(toIsoDate(date));

export function TransactionHistoryScreen({
  initialMonth = null,
  initialType = null,
  initialCategoryId = null,
}: HistoryProps) {
  const router = useRouter();
  const { colors } = useTheme();
  const [filters, setFilters] = useState<HistoryFilterState>(() => ({
    ...NO_FILTERS,
    type: initialType ?? 'all',
    categoryId: initialType ? initialCategoryId : null,
    period: initialMonth ? { kind: 'month', month: initialMonth } : { kind: 'all' },
  }));
  const [showFilters, setShowFilters] = useState(
    () => initialType !== null || initialMonth !== null,
  );
  const [limit, setLimit] = useState(HISTORY_PAGE_SIZE);

  const query = useMemo(() => toTransactionFilters(filters), [filters]);
  const { state, retry } = useTransactionHistory(query, limit);
  const categories = useCategories();

  // Any change to the filters starts again from the first page.
  const change = (patch: Partial<HistoryFilterState>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setLimit(HISTORY_PAGE_SIZE);
  };

  const open = useCallback((id: number) => router.push(trackerRoutes.transaction(id)), [router]);
  const filterCount = activeFilterCount(filters);
  const filtered = hasAnyFilter(filters);
  const page = state.status === 'ready' ? state.data : null;

  // Archived categories stay filterable, after the active ones: their transactions remain.
  const categoryOptions = useMemo(
    () =>
      categories.state.status === 'ready' && filters.type !== 'all'
        ? categories.state.data
            .filter((category) => category.type === filters.type)
            .sort((a, b) => Number(a.isArchived) - Number(b.isArchived) || compareCategories(a, b))
        : [],
    [categories.state, filters.type],
  );

  const setPeriodKind = (kind: HistoryPeriod['kind']) => {
    if (kind === filters.period.kind) return;
    change({
      period:
        kind === 'month'
          ? { kind, month: currentMonth() }
          : kind === 'range'
            ? { kind, from: null, to: null }
            : { kind },
    });
  };

  const header = (
    <View style={styles.header}>
      <SearchField
        value={filters.search}
        onChangeText={(search) => change({ search })}
        placeholder="Search descriptions"
        accessibilityLabel="Search transactions by description"
      />
      <View style={styles.toolbar}>
        <Button
          label={filterCount > 0 ? `Filters (${filterCount})` : 'Filters'}
          variant="text"
          icon={showFilters ? 'chevron-up' : 'tune-variant'}
          onPress={() => setShowFilters((open) => !open)}
        />
        {filtered ? (
          <Button label="Clear filters" variant="text" onPress={() => change(NO_FILTERS)} />
        ) : null}
      </View>
      {showFilters ? (
        <Card style={styles.filters}>
          <View style={styles.filterGroup}>
            <AppText variant="label">Type</AppText>
            <SegmentedControl
              accessibilityLabel="Transaction type"
              segments={TYPE_FILTERS}
              value={filters.type}
              onChange={(type) => change({ type, categoryId: null })}
            />
          </View>
          {filters.type === 'all' ? (
            <AppText variant="caption" tone="muted">
              Choose Expenses or Income to filter by category.
            </AppText>
          ) : (
            <CategoryPicker
              label="Category"
              layout="scroll"
              noneLabel="All categories"
              categories={categoryOptions}
              value={filters.categoryId}
              onChange={(categoryId) => change({ categoryId })}
            />
          )}
          <View style={[styles.filterGroup, styles.divided, { borderTopColor: colors.divider }]}>
            <AppText variant="label">Date</AppText>
            <SegmentedControl
              accessibilityLabel="Date filter"
              segments={PERIODS}
              value={filters.period.kind}
              onChange={setPeriodKind}
            />
            {filters.period.kind === 'month' ? (
              <MonthSelector
                month={filters.period.month}
                onChange={(month) => change({ period: { kind: 'month', month } })}
              />
            ) : null}
            {filters.period.kind === 'range' ? (
              <RangeFields
                from={filters.period.from}
                to={filters.period.to}
                onChange={(from, to) => change({ period: { kind: 'range', from, to } })}
              />
            ) : null}
          </View>
        </Card>
      ) : null}
    </View>
  );

  if (state.status === 'loading') {
    return (
      <Screen edges={BELOW_HEADER_EDGES} padded={false}>
        <LoadingView label="Loading transactions" />
      </Screen>
    );
  }
  if (state.status === 'error') {
    return (
      <Screen edges={BELOW_HEADER_EDGES} padded={false}>
        <MessageView
          icon="alert-circle-outline"
          tone="danger"
          title="Something went wrong"
          message={TRACKER_MESSAGES.loadTransactions}
          actionLabel="Try again"
          actionIcon="refresh"
          onAction={retry}
        />
      </Screen>
    );
  }

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <FlatList
        data={page?.items ?? []}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={header}
        ItemSeparatorComponent={() => (
          <View style={[styles.separator, { backgroundColor: colors.divider }]} />
        )}
        renderItem={({ item }) => <TransactionRow transaction={item} onPress={open} />}
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (page?.hasMore) setLimit((current) => current + HISTORY_PAGE_SIZE);
        }}
        ListFooterComponent={
          page?.hasMore ? (
            <View style={styles.footer}>
              <ActivityIndicator color={colors.primary} accessibilityLabel="Loading more" />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          filtered ? (
            <MessageView
              icon="magnify-close"
              title="No matching transactions"
              message="Try another search, or clear the filters to see everything."
              actionLabel="Clear filters"
              onAction={() => change(NO_FILTERS)}
            />
          ) : (
            <MessageView
              icon="receipt-text-outline"
              title="No transactions yet"
              message="Record what you spend and earn. Everything stays on this device."
              actionLabel="Add an expense"
              actionIcon="plus"
              onAction={() => router.push(trackerRoutes.newTransaction('expense'))}
            />
          )
        }
      />
      <FloatingActionButton
        label="Add"
        icon="plus"
        onPress={() =>
          router.push(
            trackerRoutes.newTransaction(filters.type === 'income' ? 'income' : 'expense'),
          )
        }
      />
    </Screen>
  );
}

function RangeFields({
  from,
  to,
  onChange,
}: {
  from: string | null;
  to: string | null;
  onChange: (from: string | null, to: string | null) => void;
}) {
  return (
    <View style={styles.range}>
      <DateField
        label="From"
        optional
        value={from ? fromIsoDate(from) : null}
        maximumDate={to ? fromIsoDate(to) : undefined}
        onChange={(date) => onChange(date ? toIsoDate(date) : null, to)}
        formatValue={formatPicked}
        placeholder="Earliest"
      />
      <DateField
        label="To"
        optional
        value={to ? fromIsoDate(to) : null}
        minimumDate={from ? fromIsoDate(from) : undefined}
        onChange={(date) => onChange(from, date ? toIsoDate(date) : null)}
        formatValue={formatPicked}
        placeholder="Latest"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: layout.fabClearance,
    flexGrow: 1,
  },
  header: { gap: spacing.sm, paddingTop: spacing.sm, paddingBottom: spacing.md },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  filters: { gap: spacing.lg },
  filterGroup: { gap: spacing.sm },
  divided: { borderTopWidth: borderWidth.hairline, paddingTop: spacing.lg },
  range: { gap: spacing.md },
  separator: { height: borderWidth.hairline },
  footer: { paddingVertical: spacing.xl },
});
