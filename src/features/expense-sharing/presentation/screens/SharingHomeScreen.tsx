import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { layout, spacing } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Avatar } from '@/shared/components/Avatar';
import { Button } from '@/shared/components/Button';
import { Card } from '@/shared/components/Card';
import { FloatingActionButton } from '@/shared/components/FloatingActionButton';
import { Icon } from '@/shared/components/Icon';
import { ListRow } from '@/shared/components/ListRow';
import { LoadingView } from '@/shared/components/LoadingView';
import { MessageView } from '@/shared/components/MessageView';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { notify } from '@/shared/feedback';

import { useSharingRepositories } from '../../data/useSharingRepositories';
import { initials, type PersonSummary } from '../../domain/models/person';
import { GroupCard } from '../components/GroupCard';
import { PersonForm } from '../components/PersonForm';
import { SHARING_MESSAGES } from '../errors';
import { useGroups, usePeople, useSelf } from '../hooks/useSharingQueries';
import { sharingRoutes } from '../routes';

/** How many active groups the home screen previews before "See all". */
const RECENT_GROUPS = 5;

export function SharingHomeScreen() {
  const { state, retry } = useSelf();

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      {state.status === 'loading' ? <LoadingView label="Loading Expense Sharing" /> : null}
      {state.status === 'error' ? (
        <MessageView
          icon="alert-circle-outline"
          tone="danger"
          title="Something went wrong"
          message={SHARING_MESSAGES.loadPeople}
          actionLabel="Try again"
          actionIcon="refresh"
          onAction={retry}
        />
      ) : null}
      {state.status === 'ready' && state.data === null ? <SelfSetup onDone={retry} /> : null}
      {state.status === 'ready' && state.data ? <SharingHome self={state.data} /> : null}
    </Screen>
  );
}

/** First use: ask for the owner's display name. This becomes the permanent self participant. */
function SelfSetup({ onDone }: { onDone: () => void }) {
  const { people } = useSharingRepositories();

  const save = async (name: string) => {
    await people.createSelf(name);
    notify(`Welcome, ${name}`);
    onDone();
  };

  return (
    <View style={styles.flex}>
      <View style={styles.setupIntro}>
        <AppText accessibilityRole="header" variant="screenTitle">
          Set up Expense Sharing
        </AppText>
        <AppText variant="body" tone="secondary">
          What should we call you? Your name identifies you in every group. It stays on this device
          and you can change it later.
        </AppText>
      </View>
      <PersonForm initialName="" onSave={save} submitLabel="Continue" label="Your name" />
    </View>
  );
}

function SharingHome({ self }: { self: PersonSummary }) {
  const router = useRouter();
  const groups = useGroups(false, RECENT_GROUPS + 1);
  const people = usePeople(false);

  const openGroup = useCallback((id: number) => router.push(sharingRoutes.group(id)), [router]);
  const newGroup = useCallback(() => router.push(sharingRoutes.newGroup), [router]);

  const groupList = groups.state.status === 'ready' ? groups.state.data : null;
  const peopleCount = people.state.status === 'ready' ? people.state.data.length : null;
  const hasGroups = groupList !== null && groupList.length > 0;

  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="body" tone="secondary">
          Keep track of who is in each group you share costs with. Everything stays on this device.
        </AppText>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <AppText accessibilityRole="header" variant="sectionTitle">
              Active groups
            </AppText>
            {hasGroups ? (
              <Button
                label="See all"
                variant="text"
                onPress={() => router.push(sharingRoutes.groups)}
              />
            ) : null}
          </View>

          {groups.state.status === 'loading' ? <LoadingView label="Loading groups" /> : null}
          {groups.state.status === 'error' ? (
            <MessageView
              icon="alert-circle-outline"
              tone="danger"
              title="Something went wrong"
              message={SHARING_MESSAGES.loadGroups}
              actionLabel="Try again"
              actionIcon="refresh"
              onAction={groups.retry}
            />
          ) : null}
          {groupList !== null && groupList.length === 0 ? (
            <Card style={styles.emptyCard}>
              <Icon name="account-group-outline" size="xl" color="primary" />
              <AppText variant="cardTitle" style={styles.center}>
                No groups yet
              </AppText>
              <AppText variant="bodySmall" tone="secondary" style={styles.center}>
                Create a group for a trip, a shared flat or anything else you split costs for.
              </AppText>
              <Button label="Create a group" icon="plus" onPress={newGroup} />
            </Card>
          ) : null}
          {groupList?.slice(0, RECENT_GROUPS).map((group) => (
            <GroupCard key={group.id} group={group} onPress={openGroup} />
          ))}
        </View>

        <View style={styles.section}>
          <AppText accessibilityRole="header" variant="sectionTitle">
            People
          </AppText>
          <Card style={styles.peopleCard}>
            <ListRow
              title="People"
              subtitle={
                peopleCount === null
                  ? 'Everyone you split costs with'
                  : `${peopleCount} ${peopleCount === 1 ? 'person' : 'people'}, including you`
              }
              leading={<Avatar initials={initials(self.name)} colorSeed={self.id} />}
              trailing={<Icon name="chevron-right" size="lg" color="textMuted" />}
              onPress={() => router.push(sharingRoutes.people)}
              accessibilityHint="Opens people"
            />
          </Card>
        </View>
      </ScrollView>
      {hasGroups ? <FloatingActionButton label="New group" icon="plus" onPress={newGroup} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  setupIntro: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: layout.screenPaddingY,
    gap: spacing.sm,
  },
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: spacing.sm,
    paddingBottom: layout.fabClearance,
    gap: layout.sectionGap,
  },
  section: { gap: spacing.md },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  emptyCard: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxl },
  center: { textAlign: 'center' },
  peopleCard: { paddingVertical: spacing.xs },
});
