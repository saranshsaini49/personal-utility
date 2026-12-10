import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { iconSize, radius, spacing, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Icon } from '@/shared/components/Icon';
import { ListRow } from '@/shared/components/ListRow';

import { formatDate } from '../../domain/dates';
import { payerSummary, type ExpenseSummary } from '../../domain/models/expense';
import { formatRupees } from '../../domain/money';

interface ExpenseListItemProps {
  expense: ExpenseSummary;
  onPress: (id: number) => void;
}

/** Description, payers and date on the left; the total on the right. */
export const ExpenseListItem = memo(function ExpenseListItem({
  expense,
  onPress,
}: ExpenseListItemProps) {
  const { colors } = useTheme();
  const amount = formatRupees(expense.amountPaise);
  const paidBy = payerSummary(expense.payers);
  const date = formatDate(expense.date);

  return (
    <ListRow
      title={expense.description}
      subtitle={`${paidBy} · ${date}`}
      onPress={() => onPress(expense.id)}
      accessibilityLabel={`${expense.description}, ${amount}, ${paidBy}, ${date}`}
      accessibilityHint="Opens the expense"
      leading={
        <View style={[styles.tile, { backgroundColor: colors.surfaceMuted }]}>
          <Icon name="receipt-text-outline" color="textSecondary" />
        </View>
      }
      trailing={
        <AppText variant="cardTitle" style={styles.amount}>
          {amount}
        </AppText>
      }
    />
  );
});

const styles = StyleSheet.create({
  tile: {
    width: iconSize.xl + spacing.sm,
    height: iconSize.xl + spacing.sm,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amount: { fontVariant: ['tabular-nums'] },
});
