import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { layout, spacing } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { FloatingActionButton } from '@/shared/components/FloatingActionButton';
import { LoadingView } from '@/shared/components/LoadingView';
import { MessageView } from '@/shared/components/MessageView';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { SearchField } from '@/shared/components/SearchField';
import { SegmentedControl } from '@/shared/components/SegmentedControl';

import type { PersonSummary } from '../../domain/models/person';
import { PersonRow } from '../components/PersonRow';
import { SHARING_MESSAGES } from '../errors';
import { usePeople } from '../hooks/useSharingQueries';
import { sharingRoutes } from '../routes';

type Filter = 'active' | 'archived';
const FILTERS = [
  { value: 'active', label: 'Active' },
  { value: 'archived', label: 'Archived' },
] as const;

const keyExtractor = (person: PersonSummary) => String(person.id);

export function PeopleScreen() {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('active');
  const [search, setSearch] = useState('');
  const archived = filter === 'archived';
  const { state, retry } = usePeople(archived, search);

  const addPerson = useCallback(() => router.push(sharingRoutes.newPerson), [router]);
  const renderItem = useCallback(
    ({ item }: { item: PersonSummary }) => (
      <PersonRow
        person={item}
        onPress={() => router.push(sharingRoutes.editPerson(item.id))}
        accessibilityHint={item.isArchived ? 'Opens restore options' : 'Opens edit options'}
      />
    ),
    [router],
  );

  const query = search.trim();

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <View style={styles.controls}>
        <SearchField
          accessibilityLabel="Search people by name"
          placeholder="Search by name"
          value={search}
          onChangeText={setSearch}
        />
        <SegmentedControl
          accessibilityLabel="Show people"
          segments={FILTERS}
          value={filter}
          onChange={setFilter}
        />
      </View>

      {state.status === 'loading' ? <LoadingView label="Loading people" /> : null}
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
      {state.status === 'ready' ? (
        <FlatList
          data={state.data}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          contentContainerStyle={state.data.length === 0 ? styles.emptyContent : styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListHeaderComponent={
            !archived && !query && state.data.length === 1 ? (
              <AppText variant="bodySmall" tone="secondary" style={styles.hint}>
                Add the people you share costs with. You can then pick them for any group.
              </AppText>
            ) : undefined
          }
          ListEmptyComponent={
            query ? (
              <MessageView
                icon="account-search-outline"
                title="No one found"
                message={`No ${archived ? 'archived ' : ''}person matches "${query}".`}
              />
            ) : (
              <MessageView
                icon="archive-outline"
                title="No archived people"
                message="People you archive are kept here. They stay in their existing groups but can't be added to new ones."
              />
            )
          }
        />
      ) : null}

      {!archived ? (
        <FloatingActionButton label="Add person" icon="account-plus-outline" onPress={addPerson} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  controls: {
    paddingHorizontal: layout.screenPaddingX,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  content: { paddingHorizontal: layout.screenPaddingX, paddingBottom: layout.fabClearance },
  emptyContent: { flexGrow: 1 },
  hint: { paddingBottom: spacing.sm },
});
