import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { iconSize, radius, spacing, touchTarget, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Icon } from '@/shared/components/Icon';
import { formatDate } from '@/shared/dates';

import type { TransactionSummary } from '../../domain/models/transaction';
import { signedAmount, spokenAmount, TYPE_STYLE } from '../trackerLabels';

interface TransactionRowProps {
  transaction: TransactionSummary;
  onPress: (id: number) => void;
}

/** One transaction: type icon, title, category and date, and the signed amount. */
export const TransactionRow = memo(function TransactionRow({
  transaction,
  onPress,
}: TransactionRowProps) {
  const { colors } = useTheme();
  const style = TYPE_STYLE[transaction.type];
  const category = `${transaction.category.name}${transaction.category.isArchived ? ' (archived)' : ''}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${transaction.title}, ${spokenAmount(transaction.type, transaction.amountPaise)}, ${category}, ${formatDate(transaction.date)}`}
      accessibilityHint="Opens the transaction"
      onPress={() => onPress(transaction.id)}
      android_ripple={{ color: colors.surfaceMuted }}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceMuted }]}
    >
      <View style={[styles.tile, { backgroundColor: colors[style.tile] }]}>
        <Icon name={style.icon} size="md" color={style.content} />
      </View>
      <View style={styles.text}>
        <AppText variant="body" numberOfLines={1}>
          {transaction.title}
        </AppText>
        <AppText variant="caption" tone="muted" numberOfLines={1}>
          {category} · {formatDate(transaction.date)}
        </AppText>
      </View>
      <AppText
        variant="cardTitle"
        tone={transaction.type === 'income' ? 'success' : 'primary'}
        style={styles.amount}
        numberOfLines={1}
      >
        {signedAmount(transaction.type, transaction.amountPaise)}
      </AppText>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    minHeight: touchTarget + spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  tile: {
    width: iconSize.xl + spacing.sm,
    height: iconSize.xl + spacing.sm,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: spacing.xxs },
  // Amounts never shrink: the title truncates first, so figures stay readable.
  amount: { flexShrink: 0, fontVariant: ['tabular-nums'] },
});
