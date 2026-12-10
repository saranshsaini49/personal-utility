import { StyleSheet, View } from 'react-native';

import { spacing } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Badge } from '@/shared/components/Badge';
import { ProgressBar } from '@/shared/components/ProgressBar';
import { formatRupees } from '@/shared/money';

import { FULL_BP, type BudgetOverview } from '../../domain/budgets';
import { BUDGET_STATUS, percentLabel, remainingLabel } from '../trackerLabels';

/** The month's budgets as one figure. Used inside a card on the dashboard and budget screen. */
export function BudgetTotals({ overview }: { overview: BudgetOverview }) {
  const { total } = overview;
  const status = BUDGET_STATUS[total.status];

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <View style={styles.flex}>
          <AppText variant="caption" tone="muted">
            Spent of budgeted
          </AppText>
          <AppText
            variant="sectionTitle"
            style={styles.tabular}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatRupees(total.spentPaise)} of {formatRupees(total.budgetPaise)}
          </AppText>
        </View>
        <AppText variant="label" style={styles.tabular}>
          {percentLabel(total.usedBp)}
        </AppText>
      </View>
      <ProgressBar
        value={total.usedBp / FULL_BP}
        color={status.bar}
        size="md"
        accessibilityLabel={`${percentLabel(total.usedBp)} of this month's budgets used`}
      />
      <AppText
        variant="bodySmall"
        tone={total.overPaise > 0 ? 'danger' : 'secondary'}
        style={styles.tabular}
      >
        {remainingLabel(total)}
      </AppText>
      {overview.overCount > 0 || overview.nearCount > 0 ? (
        <View style={styles.badges}>
          {overview.overCount > 0 ? (
            <Badge
              label={`${overview.overCount} over budget`}
              tone="danger"
              icon={BUDGET_STATUS.over.icon}
            />
          ) : null}
          {overview.nearCount > 0 ? (
            <Badge
              label={`${overview.nearCount} near limit`}
              tone="warning"
              icon={BUDGET_STATUS.near.icon}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  flex: { flex: 1 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tabular: { fontVariant: ['tabular-nums'] },
});
