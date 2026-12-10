import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';

import { borderWidth, layout, spacing, useTheme } from '@/core/theme';
import { AppText } from '@/shared/components/AppText';
import { Badge } from '@/shared/components/Badge';
import { FloatingActionButton } from '@/shared/components/FloatingActionButton';
import { Icon } from '@/shared/components/Icon';
import { ListRow } from '@/shared/components/ListRow';
import { LoadingView } from '@/shared/components/LoadingView';
import { MessageView } from '@/shared/components/MessageView';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { SegmentedControl } from '@/shared/components/SegmentedControl';

import { compareCategories, type TransactionType } from '../../domain/models/category';
import { TRACKER_MESSAGES } from '../errors';
import { useCategories } from '../hooks/useTrackerQueries';
import { trackerRoutes } from '../routes';
import { TYPE_SEGMENTS, usageLabel } from '../trackerLabels';

export function CategoriesScreen({ initialType }: { initialType?: TransactionType | null }) {
  const router = useRouter();
  const { colors } = useTheme();
  const [type, setType] = useState<TransactionType>(initialType ?? 'expense');
  const { state, retry } = useCategories();

  const sections = useMemo(() => {
    if (state.status !== 'ready') return [];
    const ofType = state.data.filter((category) => category.type === type).sort(compareCategories);
    const archived = ofType.filter((category) => category.isArchived);
    return [
      { title: 'Active', data: ofType.filter((category) => !category.isArchived) },
      ...(archived.length > 0 ? [{ title: 'Archived', data: archived }] : []),
    ];
  }, [state, type]);

  if (state.status === 'loading') {
    return (
      <Screen edges={BELOW_HEADER_EDGES} padded={false}>
        <LoadingView label="Loading categories" />
      </Screen>
    );
  }
  if (state.status === 'error') {
    return (
      <Screen edges={BELOW_HEADER_EDGES} padded={false}>
        <MessageView
          icon="alert-circle-outline"
          tone="danger"
          title="Something went wrong"
          message={TRACKER_MESSAGES.loadCategories}
          actionLabel="Try again"
          actionIcon="refresh"
          onAction={retry}
        />
      </Screen>
    );
  }

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <SectionList
        sections={sections}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.content}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={
          <View style={styles.header}>
            <SegmentedControl
              accessibilityLabel="Category type"
              segments={TYPE_SEGMENTS}
              value={type}
              onChange={setType}
            />
            <AppText variant="caption" tone="muted">
              Categories in use can be archived but not deleted, so your history keeps them.
            </AppText>
          </View>
        }
        renderSectionHeader={({ section }) => (
          <AppText variant="label" tone="muted" style={styles.sectionTitle}>
            {section.title}
          </AppText>
        )}
        renderSectionFooter={({ section }) =>
          section.data.length === 0 ? (
            <AppText variant="bodySmall" tone="secondary">
              No active {type} categories. Add one with New category.
            </AppText>
          ) : null
        }
        ItemSeparatorComponent={() => (
          <View style={[styles.separator, { backgroundColor: colors.divider }]} />
        )}
        renderItem={({ item }) => (
          <ListRow
            title={item.name}
            subtitle={usageLabel(item)}
            onPress={() => router.push(trackerRoutes.category(item.id))}
            accessibilityHint="Opens the category"
            trailing={
              item.isArchived ? (
                <Badge label="Archived" icon="archive-outline" />
              ) : (
                <Icon name="chevron-right" size="lg" color="textMuted" />
              )
            }
          />
        )}
      />
      <FloatingActionButton
        label="New category"
        icon="plus"
        onPress={() => router.push(trackerRoutes.newCategory(type))}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screenPaddingX,
    paddingBottom: layout.fabClearance,
  },
  header: { gap: spacing.sm, paddingTop: spacing.sm },
  sectionTitle: { paddingTop: spacing.xl, paddingBottom: spacing.xs },
  separator: { height: borderWidth.hairline },
});
