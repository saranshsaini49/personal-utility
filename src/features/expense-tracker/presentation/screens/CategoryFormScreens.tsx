import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { borderWidth, spacing, useTheme } from '@/core/theme';
import { Button } from '@/shared/components/Button';
import { InlineNotice } from '@/shared/components/InlineNotice';
import { RequestGate } from '@/shared/components/RequestGate';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { confirmDestructive, notify } from '@/shared/feedback';

import { useTrackerRepositories } from '../../data/useTrackerRepositories';
import {
  isCategoryUsed,
  type CategoryInput,
  type CategoryWithUsage,
  type TransactionType,
} from '../../domain/models/category';
import { CategoryForm } from '../components/CategoryForm';
import { describeTrackerError, TRACKER_MESSAGES } from '../errors';
import { useCategory } from '../hooks/useTrackerQueries';
import { trackerRoutes } from '../routes';
import { usageLabel } from '../trackerLabels';

export function AddCategoryScreen({ type }: { type: TransactionType }) {
  const router = useRouter();
  const { categories } = useTrackerRepositories();

  const save = async (input: CategoryInput) => {
    await categories.create(input);
    notify(`${input.name} added`);
    router.back();
  };

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <CategoryForm
        initialValues={{ name: '', type }}
        onSave={save}
        onCancel={router.back}
        submitLabel="Add category"
      />
    </Screen>
  );
}

export function EditCategoryScreen({ categoryId }: { categoryId: number | null }) {
  const router = useRouter();
  const { state, retry, refresh } = useCategory(categoryId);

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <RequestGate
        state={state}
        onRetry={retry}
        loadingLabel="Loading category"
        errorMessage={TRACKER_MESSAGES.loadCategory}
        notFound={{
          icon: 'shape-outline',
          title: 'Category not found',
          message: TRACKER_MESSAGES.missingCategory,
          actionLabel: 'Back to categories',
          onAction: () => router.dismissTo(trackerRoutes.categories),
        }}
      >
        {(category) => (
          <EditCategory key={category.id} category={category} onChanged={() => void refresh()} />
        )}
      </RequestGate>
    </Screen>
  );
}

function EditCategory({
  category,
  onChanged,
}: {
  category: CategoryWithUsage;
  onChanged: () => void;
}) {
  const router = useRouter();
  const { colors } = useTheme();
  const { categories } = useTrackerRepositories();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const used = isCategoryUsed(category);

  const run = async (action: () => Promise<void>, success: string, leave: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      notify(success);
      if (leave) {
        router.back();
      } else {
        setBusy(false);
        onChanged();
      }
    } catch (reason) {
      setBusy(false);
      setError(describeTrackerError('category', reason, TRACKER_MESSAGES.save));
    }
  };

  // Archiving is reversible and changes no data, so it does not ask for confirmation.
  const toggleArchived = () =>
    void run(
      () => categories.setArchived(category.id, !category.isArchived),
      category.isArchived ? `${category.name} restored` : `${category.name} archived`,
      false,
    );

  const confirmDelete = () =>
    confirmDestructive({
      title: 'Delete this category?',
      message: `"${category.name}" is not used by any transaction or budget. It will be removed permanently.`,
      confirmLabel: 'Delete',
      onConfirm: () =>
        void run(() => categories.remove(category.id), `${category.name} deleted`, true),
    });

  return (
    <CategoryForm
      initialValues={{ name: category.name, type: category.type }}
      typeLockedReason={
        used ? `${usageLabel(category)} use this category, so its type can't change.` : undefined
      }
      onSave={async (input) => {
        await categories.update(category.id, input);
        notify('Category saved');
        router.back();
      }}
      onCancel={router.back}
      submitLabel="Save changes"
    >
      <View style={[styles.manage, { borderTopColor: colors.divider }]}>
        {category.isArchived ? (
          <InlineNotice message="Archived: kept on its transactions and budgets, but it can't be picked for new ones." />
        ) : null}
        {error ? <InlineNotice tone="danger" message={error} /> : null}
        <Button
          label={category.isArchived ? 'Restore category' : 'Archive category'}
          variant="outline"
          icon={category.isArchived ? 'archive-arrow-up-outline' : 'archive-outline'}
          busy={busy}
          onPress={toggleArchived}
        />
        {used ? null : (
          <Button
            label="Delete category"
            variant="destructive"
            icon="trash-can-outline"
            disabled={busy}
            onPress={confirmDelete}
            accessibilityHint="Asks for confirmation before deleting"
          />
        )}
      </View>
    </CategoryForm>
  );
}

const styles = StyleSheet.create({
  manage: {
    gap: spacing.sm,
    borderTopWidth: borderWidth.hairline,
    paddingTop: spacing.xl,
    marginTop: spacing.lg,
  },
});
