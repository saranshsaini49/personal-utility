import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { layout, spacing } from '@/core/theme';
import { FloatingActionButton } from '@/shared/components/FloatingActionButton';
import { LoadingView } from '@/shared/components/LoadingView';
import { MessageView } from '@/shared/components/MessageView';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { SegmentedControl } from '@/shared/components/SegmentedControl';

import type { GroupSummary } from '../../domain/models/group';
import { GroupCard } from '../components/GroupCard';
import { SHARING_MESSAGES } from '../errors';
import { useGroups } from '../hooks/useSharingQueries';
import { sharingRoutes } from '../routes';

type Filter = 'active' | 'archived';
const FILTERS = [
  { value: 'active', label: 'Active' },
  { value: 'archived', label: 'Archived' },
] as const;

const keyExtractor = (group: GroupSummary) => String(group.id);
const Separator = () => <View style={styles.separator} />;

export function GroupsScreen() {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('active');
  const archived = filter === 'archived';
  const { state, retry } = useGroups(archived);

  const openGroup = useCallback((id: number) => router.push(sharingRoutes.group(id)), [router]);
  const newGroup = useCallback(() => router.push(sharingRoutes.newGroup), [router]);
  const renderItem = useCallback(
    ({ item }: { item: GroupSummary }) => <GroupCard group={item} onPress={openGroup} />,
    [openGroup],
  );

  const isEmptyActive = state.status === 'ready' && state.data.length === 0 && !archived;

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <View style={styles.filter}>
        <SegmentedControl
          accessibilityLabel="Show groups"
          segments={FILTERS}
          value={filter}
          onChange={setFilter}
        />
      </View>

      {state.status === 'loading' ? <LoadingView label="Loading groups" /> : null}
      {state.status === 'error' ? (
        <MessageView
          icon="alert-circle-outline"
          tone="danger"
          title="Something went wrong"
          message={SHARING_MESSAGES.loadGroups}
          actionLabel="Try again"
          actionIcon="refresh"
          onAction={retry}
        />
      ) : null}
      {state.status === 'ready' ? (
        <FlatList
          data={state.data}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          ItemSeparatorComponent={Separator}
          contentContainerStyle={state.data.length === 0 ? styles.emptyContent : styles.content}
          ListEmptyComponent={
            archived ? (
              <MessageView
                icon="archive-outline"
                title="No archived groups"
                message="Groups you archive are kept here, read-only, with their members."
              />
            ) : (
              <MessageView
                icon="account-group-outline"
                title="No groups yet"
                message="Create a group for a trip, a shared flat or anything else you split costs for."
                actionLabel="Create a group"
                actionIcon="plus"
                onAction={newGroup}
              />
            )
          }
        />
      ) : null}

      {!archived && state.status === 'ready' && !isEmptyActive ? (
        <FloatingActionButton label="New group" icon="plus" onPress={newGroup} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  filter: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  content: { paddingHorizontal: layout.screenPaddingX, paddingBottom: layout.fabClearance },
  emptyContent: { flexGrow: 1 },
  separator: { height: spacing.md },
});
