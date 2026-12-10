import { StyleSheet, View } from 'react-native';

import { spacing } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Badge } from '@/shared/components/Badge';
import { Card } from '@/shared/components/Card';
import { ProgressBar } from '@/shared/components/ProgressBar';
import { formatRupees } from '@/shared/money';

import { FULL_BP, type BudgetLine } from '../../domain/budgets';
import { BUDGET_STATUS, percentLabel, remainingLabel } from '../trackerLabels';

/**
 * One category budget. The bar is capped at full width, but the percentage and the over-budget
 * amount show the real figures.
 */
export function BudgetRow({ line, onPress }: { line: BudgetLine; onPress: (id: number) => void }) {
  const { progress } = line;
  const status = BUDGET_STATUS[progress.status];
  const name = `${line.category.name}${line.category.isArchived ? ' (archived)' : ''}`;

  return (
    <Card
      onPress={() => onPress(line.id)}
      accessibilityLabel={`${name}: ${formatRupees(progress.spentPaise)} of ${formatRupees(progress.budgetPaise)} spent, ${percentLabel(progress.usedBp)}. ${status.label}. ${remainingLabel(progress)}.`}
      accessibilityHint="Opens the budget"
      style={styles.card}
    >
      <View style={styles.header}>
        <AppText variant="cardTitle" numberOfLines={2} style={styles.flex}>
          {name}
        </AppText>
        <Badge label={status.label} tone={status.badge} icon={status.icon} />
      </View>
      <ProgressBar
        value={progress.usedBp / FULL_BP}
        color={status.bar}
        size="md"
        accessibilityLabel={`${percentLabel(progress.usedBp)} of the ${line.category.name} budget used`}
      />
      <View style={styles.figures}>
        <AppText variant="bodySmall" tone="secondary" style={[styles.flex, styles.tabular]}>
          {formatRupees(progress.spentPaise)} of {formatRupees(progress.budgetPaise)}
        </AppText>
        <AppText variant="label" style={styles.tabular}>
          {percentLabel(progress.usedBp)}
        </AppText>
      </View>
      <AppText
        variant="caption"
        tone={progress.overPaise > 0 ? 'danger' : 'muted'}
        style={styles.tabular}
      >
        {remainingLabel(progress)}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  flex: { flex: 1 },
  figures: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.md },
  tabular: { fontVariant: ['tabular-nums'] },
});
