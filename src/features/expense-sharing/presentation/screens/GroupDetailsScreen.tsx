import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { borderWidth, layout, spacing, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Badge } from '@/shared/components/Badge';
import { Button } from '@/shared/components/Button';
import { Card } from '@/shared/components/Card';
import { Icon } from '@/shared/components/Icon';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { RequestGate } from '@/shared/components/RequestGate';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { confirmDestructive, notify } from '@/shared/feedback';

import { useSharingRepositories } from '../../data/useSharingRepositories';
import { formatDateRange } from '../../domain/dates';
import { isEditable, type GroupDetails } from '../../domain/models/group';
import { memberCountLabel } from '../components/GroupCard';
import { GroupExpenses } from '../components/GroupExpenses';
import { GroupSettlements } from '../components/GroupSettlements';
import { PersonRow } from '../components/PersonRow';
import { describeSharingError, SHARING_MESSAGES } from '../errors';
import { useGroup } from '../hooks/useSharingQueries';
import { sharingRoutes } from '../routes';

export function GroupDetailsScreen({ groupId }: { groupId: number | null }) {
  const router = useRouter();
  const { state, retry } = useGroup(groupId);

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <RequestGate
        state={state}
        onRetry={retry}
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
        {(group) => <GroupDetailsView group={group} onChanged={retry} />}
      </RequestGate>
    </Screen>
  );
}

function GroupDetailsView({ group, onChanged }: { group: GroupDetails; onChanged: () => void }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { groups } = useSharingRepositories();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const editable = isEditable(group);
  const dates = formatDateRange(group.startDate, group.endDate);

  const setArchived = async (archived: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await groups.setArchived(group.id, archived);
      notify(archived ? 'Group archived' : 'Group restored');
      onChanged();
    } catch (reason) {
      setError(describeSharingError('archive group', reason));
    } finally {
      setBusy(false);
    }
  };

  const confirmArchive = () =>
    confirmDestructive({
      title: 'Archive this group?',
      message: `"${group.name}" will move to Archived and become read-only. Its members are kept, and you can restore it at any time.`,
      confirmLabel: 'Archive',
      onConfirm: () => void setArchived(true),
    });

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.heading}>
        <AppText accessibilityRole="header" variant="screenTitle">
          {group.name}
        </AppText>
        {group.description ? (
          <AppText variant="body" tone="secondary" selectable>
            {group.description}
          </AppText>
        ) : null}
        <View style={styles.metaRow}>
          {dates ? (
            <View style={styles.meta} accessible accessibilityLabel={`Dates: ${dates}`}>
              <Icon name="calendar-blank-outline" size="sm" color="textMuted" />
              <AppText variant="caption" tone="secondary">
                {dates}
              </AppText>
            </View>
          ) : null}
          {!editable ? <Badge label="Archived" icon="archive-outline" /> : null}
        </View>
      </View>

      {!editable ? (
        <InlineNotice message="This group is archived and read-only. Restore it to edit details or members." />
      ) : null}

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <View>
            <AppText accessibilityRole="header" variant="sectionTitle">
              Members
            </AppText>
            <AppText variant="caption" tone="muted">
              {memberCountLabel(group.members.length)}
            </AppText>
          </View>
          {editable ? (
            <Button
              label="Manage"
              variant="text"
              icon="account-multiple-plus-outline"
              onPress={() => router.push(sharingRoutes.members(group.id))}
              disabled={busy}
              accessibilityHint="Add or remove members"
            />
          ) : null}
        </View>
        <Card style={styles.members}>
          {group.members.map((member, index) => (
            <View
              key={member.id}
              style={
                index > 0 && {
                  borderTopWidth: borderWidth.hairline,
                  borderTopColor: colors.divider,
                }
              }
            >
              <PersonRow person={member} />
            </View>
          ))}
        </Card>
      </View>

      <GroupExpenses groupId={group.id} editable={editable} />

      <GroupSettlements groupId={group.id} />

      <View style={[styles.manage, { borderTopColor: colors.divider }]}>
        {error ? <InlineNotice tone="danger" message={error} /> : null}
        {editable ? (
          <>
            <Button
              label="Edit group"
              variant="outline"
              icon="pencil-outline"
              onPress={() => router.push(sharingRoutes.editGroup(group.id))}
              disabled={busy}
            />
            <Button
              label="Archive group"
              variant="destructive"
              icon="archive-outline"
              onPress={confirmArchive}
              busy={busy}
              accessibilityHint="Asks for confirmation before archiving"
            />
          </>
        ) : (
          <Button
            label="Restore group"
            variant="outline"
            icon="archive-arrow-up-outline"
            onPress={() => void setArchived(false)}
            busy={busy}
          />
        )}
      </View>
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
  heading: { gap: spacing.sm },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  section: { gap: spacing.md },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  members: { paddingVertical: spacing.xs },
  manage: { gap: spacing.sm, borderTopWidth: borderWidth.hairline, paddingTop: spacing.xl },
});
