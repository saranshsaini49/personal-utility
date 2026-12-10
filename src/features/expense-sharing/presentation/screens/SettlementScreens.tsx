import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { borderWidth, layout, spacing, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Avatar } from '@/shared/components/Avatar';
import { Badge } from '@/shared/components/Badge';
import { Button } from '@/shared/components/Button';
import { Card } from '@/shared/components/Card';
import { Icon } from '@/shared/components/Icon';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { LoadingView } from '@/shared/components/LoadingView';
import { MessageView } from '@/shared/components/MessageView';
import { RequestGate } from '@/shared/components/RequestGate';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { confirmDestructive, notify } from '@/shared/feedback';

import { useSharingRepositories } from '../../data/useSharingRepositories';
import { formatDate, toIsoDate } from '../../domain/dates';
import { isSharingError } from '../../domain/errors';
import { isEditable, type GroupDetails } from '../../domain/models/group';
import { initials } from '../../domain/models/person';
import type { SettlementDetails, SettlementInput } from '../../domain/models/settlement';
import { formatRupees } from '../../domain/money';
import {
  emptySettlementForm,
  toSettlementFormValues,
} from '../../domain/validation/settlementValidation';
import { personLabel } from '../balanceLabels';
import { SettlementForm } from '../components/SettlementForm';
import { describeSharingError, SHARING_MESSAGES } from '../errors';
import { useGroup, useGroupBalances, useSettlement } from '../hooks/useSharingQueries';
import { sharingRoutes } from '../routes';

function Archived({ onBack }: { onBack: () => void }) {
  return (
    <MessageView
      icon="archive-outline"
      title="This group is archived"
      message="Archived groups are read-only. Restore the group to record or change payments."
      actionLabel="Back"
      onAction={onBack}
    />
  );
}

/** Loads the group and its balances, then renders the form. */
function WithGroupAndBalances({
  groupId,
  children,
}: {
  groupId: number | null;
  children: (group: GroupDetails, nets: { personId: number; netPaise: number }[]) => ReactNode;
}) {
  const router = useRouter();
  const group = useGroup(groupId);
  const balances = useGroupBalances(groupId);

  return (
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
      {(details) => {
        if (!isEditable(details)) {
          return <Archived onBack={router.back} />;
        }
        if (balances.state.status === 'loading') {
          return <LoadingView label="Loading balances" />;
        }
        if (balances.state.status === 'error' || balances.state.data === null) {
          return (
            <MessageView
              icon="alert-circle-outline"
              tone="danger"
              title="Something went wrong"
              message={SHARING_MESSAGES.loadBalances}
              actionLabel="Try again"
              actionIcon="refresh"
              onAction={balances.retry}
            />
          );
        }
        const nets = balances.state.data.balances.map((b) => ({
          personId: b.person.id,
          netPaise: b.netPaise,
        }));
        return children(details, nets);
      }}
    </RequestGate>
  );
}

export function RecordSettlementScreen({
  groupId,
  prefill,
}: {
  groupId: number | null;
  prefill?: { fromPersonId: number | null; toPersonId: number | null; amountPaise: number | null };
}) {
  const router = useRouter();
  const { settlements } = useSharingRepositories();

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <WithGroupAndBalances groupId={groupId}>
        {(group, nets) => {
          const save = async (input: SettlementInput) => {
            await settlements.create(group.id, input);
            notify('Payment recorded');
            router.back();
          };
          return (
            <SettlementForm
              initialValues={emptySettlementForm(toIsoDate(new Date()), prefill)}
              members={group.members}
              balances={nets}
              onSave={save}
              onCancel={router.back}
              submitLabel="Record payment"
            />
          );
        }}
      </WithGroupAndBalances>
    </Screen>
  );
}

export function EditSettlementScreen({ settlementId }: { settlementId: number | null }) {
  const router = useRouter();
  const settlement = useSettlement(settlementId);
  const groupId =
    settlement.state.status === 'ready' ? (settlement.state.data?.groupId ?? null) : null;
  const { settlements } = useSharingRepositories();

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <RequestGate
        state={settlement.state}
        onRetry={settlement.retry}
        loadingLabel="Loading payment"
        errorMessage={SHARING_MESSAGES.loadSettlement}
        notFound={{
          icon: 'cash-remove',
          title: 'Payment not found',
          message: SHARING_MESSAGES.missingSettlement,
          actionLabel: 'Back',
          onAction: router.back,
        }}
      >
        {(details) =>
          details.group.isArchived ? (
            <Archived onBack={router.back} />
          ) : (
            <WithGroupAndBalances groupId={groupId}>
              {(group, nets) => (
                <SettlementForm
                  key={details.id}
                  initialValues={toSettlementFormValues(details)}
                  members={group.members}
                  existingPersonIds={new Set([details.from.id, details.to.id])}
                  balances={nets}
                  editing={{
                    fromPersonId: details.from.id,
                    toPersonId: details.to.id,
                    amountPaise: details.amountPaise,
                  }}
                  onSave={async (input) => {
                    await settlements.update(details.id, input);
                    notify('Payment saved');
                    router.back();
                  }}
                  onCancel={router.back}
                  submitLabel="Save changes"
                />
              )}
            </WithGroupAndBalances>
          )
        }
      </RequestGate>
    </Screen>
  );
}

export function SettlementDetailsScreen({ settlementId }: { settlementId: number | null }) {
  const router = useRouter();
  const { state, retry } = useSettlement(settlementId);

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <RequestGate
        state={state}
        onRetry={retry}
        loadingLabel="Loading payment"
        errorMessage={SHARING_MESSAGES.loadSettlement}
        notFound={{
          icon: 'cash-remove',
          title: 'Payment not found',
          message: SHARING_MESSAGES.missingSettlement,
          actionLabel: 'Back',
          onAction: router.back,
        }}
      >
        {(settlement) => <SettlementDetailsView settlement={settlement} />}
      </RequestGate>
    </Screen>
  );
}

function SettlementDetailsView({ settlement }: { settlement: SettlementDetails }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { settlements } = useSharingRepositories();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editable = !settlement.group.isArchived;
  const amount = formatRupees(settlement.amountPaise);
  const from = personLabel(settlement.from);
  const to = personLabel(settlement.to);

  const remove = async () => {
    setDeleting(true);
    setError(null);
    try {
      await settlements.remove(settlement.id);
      notify('Payment deleted');
      router.back();
    } catch (reason) {
      setDeleting(false);
      const message = describeSharingError('delete settlement', reason);
      setError(isSharingError(reason) ? message : SHARING_MESSAGES.deleteSettlement);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.heading}>
        <AppText variant="metric" style={styles.tabular}>
          {amount}
        </AppText>
        <AppText accessibilityRole="header" variant="screenTitle">
          {from} paid {to}
        </AppText>
        <View style={styles.meta}>
          <AppText variant="bodySmall" tone="secondary">
            {formatDate(settlement.date)} · {settlement.group.name}
          </AppText>
          {!editable ? <Badge label="Archived group" icon="archive-outline" /> : null}
        </View>
      </View>

      <Card>
        <View style={styles.parties} accessible accessibilityLabel={`${from} paid ${to} ${amount}`}>
          <View style={styles.party}>
            <Avatar
              initials={initials(settlement.from.name)}
              colorSeed={settlement.from.id}
              size="lg"
            />
            <AppText variant="label" numberOfLines={1}>
              {from}
            </AppText>
            {settlement.from.isArchived ? <Badge label="Archived" /> : null}
          </View>
          <Icon name="arrow-right" size="lg" color="textMuted" />
          <View style={styles.party}>
            <Avatar
              initials={initials(settlement.to.name)}
              colorSeed={settlement.to.id}
              size="lg"
            />
            <AppText variant="label" numberOfLines={1}>
              {to}
            </AppText>
            {settlement.to.isArchived ? <Badge label="Archived" /> : null}
          </View>
        </View>
      </Card>

      {settlement.notes ? (
        <View style={styles.section}>
          <AppText accessibilityRole="header" variant="sectionTitle">
            Notes
          </AppText>
          <AppText variant="body" selectable>
            {settlement.notes}
          </AppText>
        </View>
      ) : null}

      {editable ? (
        <View style={[styles.manage, { borderTopColor: colors.divider }]}>
          {error ? <InlineNotice tone="danger" message={error} /> : null}
          <Button
            label="Edit payment"
            variant="outline"
            icon="pencil-outline"
            onPress={() => router.push(sharingRoutes.editSettlement(settlement.id))}
            disabled={deleting}
          />
          <Button
            label="Delete payment"
            variant="destructive"
            icon="trash-can-outline"
            busy={deleting}
            accessibilityHint="Asks for confirmation before deleting"
            onPress={() =>
              confirmDestructive({
                title: 'Delete this payment?',
                message: `${from} paid ${to} ${amount}. Deleting it puts that amount back into the balances. This cannot be undone.`,
                confirmLabel: 'Delete',
                onConfirm: () => void remove(),
              })
            }
          />
        </View>
      ) : (
        <InlineNotice message="This group is archived, so its payments are read-only." />
      )}
    </ScrollView>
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
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md },
  parties: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    gap: spacing.md,
  },
  party: { flex: 1, alignItems: 'center', gap: spacing.sm },
  section: { gap: spacing.sm },
  manage: { gap: spacing.sm, borderTopWidth: borderWidth.hairline, paddingTop: spacing.xl },
  tabular: { fontVariant: ['tabular-nums'] },
});
