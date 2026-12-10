import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { borderWidth, iconSize, radius, spacing, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Card } from '@/shared/components/Card';
import { Icon } from '@/shared/components/Icon';
import { ListRow } from '@/shared/components/ListRow';
import { LoadingView } from '@/shared/components/LoadingView';
import { MessageView } from '@/shared/components/MessageView';

import { formatDate } from '../../domain/dates';
import { formatRupees } from '../../domain/money';
import { personLabel } from '../balanceLabels';
import { SHARING_MESSAGES } from '../errors';
import { useGroupSettlements } from '../hooks/useSharingQueries';
import { sharingRoutes } from '../routes';

/** Recorded payments in the group, newest first. Hidden until there is at least one. */
export function GroupSettlements({ groupId }: { groupId: number }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { state, retry } = useGroupSettlements(groupId);

  if (state.status === 'loading') {
    return <LoadingView label="Loading payments" />;
  }
  if (state.status === 'error') {
    return (
      <MessageView
        icon="alert-circle-outline"
        tone="danger"
        title="Something went wrong"
        message={SHARING_MESSAGES.loadSettlements}
        actionLabel="Try again"
        actionIcon="refresh"
        onAction={retry}
      />
    );
  }
  if (state.data.length === 0) {
    return null;
  }

  return (
    <View style={styles.section}>
      <View>
        <AppText accessibilityRole="header" variant="sectionTitle">
          Payments
        </AppText>
        <AppText variant="caption" tone="muted">
          {state.data.length} recorded {state.data.length === 1 ? 'payment' : 'payments'}
        </AppText>
      </View>
      <Card style={styles.list}>
        {state.data.map((settlement, index) => {
          const title = `${personLabel(settlement.from)} paid ${personLabel(settlement.to)}`;
          const amount = formatRupees(settlement.amountPaise);
          const date = formatDate(settlement.date);
          return (
            <View
              key={settlement.id}
              style={
                index > 0 && {
                  borderTopWidth: borderWidth.hairline,
                  borderTopColor: colors.divider,
                }
              }
            >
              <ListRow
                title={title}
                subtitle={settlement.notes ? `${date} · ${settlement.notes}` : date}
                onPress={() => router.push(sharingRoutes.settlement(settlement.id))}
                accessibilityLabel={`${title} ${amount}, ${date}`}
                accessibilityHint="Opens the payment"
                leading={
                  <View style={[styles.tile, { backgroundColor: colors.successSoft }]}>
                    <Icon name="cash-check" color="success" />
                  </View>
                }
                trailing={
                  <AppText variant="cardTitle" style={styles.tabular}>
                    {amount}
                  </AppText>
                }
              />
            </View>
          );
        })}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  list: { paddingVertical: spacing.xs },
  tile: {
    width: iconSize.xl + spacing.sm,
    height: iconSize.xl + spacing.sm,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabular: { fontVariant: ['tabular-nums'] },
});
