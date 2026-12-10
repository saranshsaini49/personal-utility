import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { borderWidth, layout, spacing, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Avatar } from '@/shared/components/Avatar';
import { Button } from '@/shared/components/Button';
import { Card } from '@/shared/components/Card';
import { Icon } from '@/shared/components/Icon';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { MessageView } from '@/shared/components/MessageView';
import { RequestGate } from '@/shared/components/RequestGate';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';

import type { GroupBalances, PersonBalance } from '../../domain/balances';
import type { GroupDetails } from '../../domain/models/group';
import { initials } from '../../domain/models/person';
import { formatRupees } from '../../domain/money';
import { netLabel, personLabel } from '../balanceLabels';
import { PersonBadge } from '../components/PersonRow';
import { SHARING_MESSAGES } from '../errors';
import { useGroup, useGroupBalances } from '../hooks/useSharingQueries';
import { sharingRoutes } from '../routes';

export function GroupBalancesScreen({ groupId }: { groupId: number | null }) {
  const router = useRouter();
  const group = useGroup(groupId);
  const balances = useGroupBalances(groupId);

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <RequestGate
        state={group.state}
        onRetry={group.retry}
        loadingLabel="Loading group"
        errorMessage={SHARING_MESSAGES.loadGroup}
        notFound={{
          icon: 'account-group-outline',
          title: 'Group not found',
          message: SHARING_MESSAGES.missingGroup,
          actionLabel: 'Back to groups',
          onAction: () => router.dismissTo(sharingRoutes.groups),
        }}
      >
        {(details) => (
          <RequestGate
            state={balances.state}
            onRetry={balances.retry}
            loadingLabel="Loading balances"
            errorMessage={SHARING_MESSAGES.loadBalances}
            notFound={{
              icon: 'account-group-outline',
              title: 'Group not found',
              message: SHARING_MESSAGES.missingGroup,
              actionLabel: 'Back',
              onAction: router.back,
            }}
          >
            {(data) => <BalancesView group={details} data={data} />}
          </RequestGate>
        )}
      </RequestGate>
    </Screen>
  );
}

function BalancesView({ group, data }: { group: GroupDetails; data: GroupBalances }) {
  const router = useRouter();
  const { colors } = useTheme();
  const editable = !group.isArchived;
  const byId = new Map(data.balances.map((b) => [b.person.id, b.person]));

  if (data.expenseCount === 0 && data.settlementCount === 0) {
    return (
      <MessageView
        icon="scale-balance"
        title="No balances yet"
        message="Balances appear once the group has expenses or payments."
      />
    );
  }

  const settled = data.suggestions.length === 0;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.heading}>
        <AppText accessibilityRole="header" variant="screenTitle">
          {group.name}
        </AppText>
        <AppText variant="bodySmall" tone="secondary">
          Based on {data.expenseCount} {data.expenseCount === 1 ? 'expense' : 'expenses'}
          {data.settlementCount > 0
            ? ` and ${data.settlementCount} recorded ${data.settlementCount === 1 ? 'payment' : 'payments'}`
            : ''}
          . Balances update automatically.
        </AppText>
      </View>

      {group.isArchived ? (
        <InlineNotice message="This group is archived. These are its final balances, shown read-only." />
      ) : null}

      <View style={styles.section}>
        <AppText accessibilityRole="header" variant="sectionTitle">
          Suggested payments
        </AppText>
        {settled ? (
          <InlineNotice tone="success" message="Everyone is settled up. No payments needed." />
        ) : (
          <>
            <Card style={styles.list}>
              {data.suggestions.map((suggestion, index) => {
                const from = byId.get(suggestion.fromPersonId)!;
                const to = byId.get(suggestion.toPersonId)!;
                const amount = formatRupees(suggestion.amountPaise);
                const label = `${personLabel(from)} ${from.isSelf ? 'pay' : 'pays'} ${personLabel(to)} ${amount}`;
                return (
                  <Pressable
                    key={`${suggestion.fromPersonId}-${suggestion.toPersonId}`}
                    disabled={!editable}
                    onPress={() =>
                      router.push(
                        sharingRoutes.newSettlement(group.id, {
                          from: suggestion.fromPersonId,
                          to: suggestion.toPersonId,
                          amountPaise: suggestion.amountPaise,
                        }),
                      )
                    }
                    accessibilityRole={editable ? 'button' : undefined}
                    accessibilityLabel={label}
                    accessibilityHint={editable ? 'Records this payment' : undefined}
                    android_ripple={{ color: colors.surfaceMuted }}
                    style={[
                      styles.suggestion,
                      index > 0 && {
                        borderTopWidth: borderWidth.hairline,
                        borderTopColor: colors.divider,
                      },
                    ]}
                  >
                    <Avatar initials={initials(from.name)} colorSeed={from.id} />
                    <Icon name="arrow-right" color="textMuted" />
                    <Avatar initials={initials(to.name)} colorSeed={to.id} />
                    <View style={styles.flex}>
                      <AppText variant="body" numberOfLines={2}>
                        {personLabel(from)} {from.isSelf ? 'pay' : 'pays'} {personLabel(to)}
                      </AppText>
                    </View>
                    <AppText variant="cardTitle" style={styles.tabular}>
                      {amount}
                    </AppText>
                  </Pressable>
                );
              })}
            </Card>
            <AppText variant="caption" tone="muted">
              {editable
                ? 'Suggestions only. Tap one to record it, or record any other payment below.'
                : 'Suggestions only.'}
            </AppText>
          </>
        )}
      </View>

      {editable ? (
        <Button
          label="Record a payment"
          icon="cash-plus"
          variant={settled ? 'outline' : 'primary'}
          onPress={() => router.push(sharingRoutes.newSettlement(group.id))}
        />
      ) : null}

      <View style={styles.section}>
        <AppText accessibilityRole="header" variant="sectionTitle">
          Balances
        </AppText>
        <Card style={styles.list}>
          {data.balances.map((balance, index) => (
            <BalanceRow key={balance.person.id} balance={balance} first={index === 0} />
          ))}
        </Card>
      </View>
    </ScrollView>
  );
}

function BalanceRow({ balance, first }: { balance: PersonBalance; first: boolean }) {
  const { colors } = useTheme();
  const { person, paidPaise, owedPaise, sentPaise, receivedPaise, netPaise } = balance;
  const net = netLabel(netPaise, person.isSelf);
  const paid = formatRupees(paidPaise);
  const owed = formatRupees(owedPaise);
  const payments = [
    sentPaise > 0 ? `Paid back ${formatRupees(sentPaise)}` : null,
    receivedPaise > 0 ? `Received ${formatRupees(receivedPaise)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View
      accessible
      accessibilityLabel={`${personLabel(person)}${person.isArchived ? ', archived' : ''}: paid ${paid}, share ${owed}${payments ? `, ${payments.toLowerCase()}` : ''}, ${net.text}`}
      style={[
        styles.balance,
        !first && { borderTopWidth: borderWidth.hairline, borderTopColor: colors.divider },
      ]}
    >
      <Avatar initials={initials(person.name)} colorSeed={person.id} />
      <View style={styles.flex}>
        <View style={styles.nameRow}>
          <AppText variant="body" numberOfLines={1} style={styles.shrink}>
            {person.name}
          </AppText>
          <PersonBadge person={person} />
        </View>
        <AppText variant="caption" tone="muted" style={styles.tabular}>
          Paid {paid} · Share {owed}
        </AppText>
        {payments ? (
          <AppText variant="caption" tone="muted" style={styles.tabular}>
            {payments}
          </AppText>
        ) : null}
        <AppText variant="label" tone={net.tone} style={styles.tabular}>
          {net.text}
        </AppText>
      </View>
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
  heading: { gap: spacing.xs },
  section: { gap: spacing.md },
  list: { paddingVertical: spacing.xs },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  balance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1, gap: spacing.xxs },
  shrink: { flexShrink: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
});
