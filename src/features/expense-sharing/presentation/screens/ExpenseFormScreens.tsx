import { useRouter } from 'expo-router';

import { LoadingView } from '@/shared/components/LoadingView';
import { MessageView } from '@/shared/components/MessageView';
import { RequestGate } from '@/shared/components/RequestGate';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { notify } from '@/shared/feedback';

import { useSharingRepositories } from '../../data/useSharingRepositories';
import { toIsoDate } from '../../domain/dates';
import type { ExpenseDetails, ExpenseInput } from '../../domain/models/expense';
import { isEditable, type GroupDetails } from '../../domain/models/group';
import { emptyExpenseForm, toExpenseFormValues } from '../../domain/validation/expenseValidation';
import { ExpenseForm } from '../components/ExpenseForm';
import { SHARING_MESSAGES } from '../errors';
import { useExpense, useGroup } from '../hooks/useSharingQueries';
import { sharingRoutes } from '../routes';

function ArchivedGroupMessage({ onBack }: { onBack: () => void }) {
  return (
    <MessageView
      icon="archive-outline"
      title="This group is archived"
      message="Archived groups are read-only. Restore the group to add or change expenses."
      actionLabel="Back"
      onAction={onBack}
    />
  );
}

export function AddExpenseScreen({ groupId }: { groupId: number | null }) {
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
        {(group) =>
          isEditable(group) ? (
            <AddExpenseForm group={group} />
          ) : (
            <ArchivedGroupMessage onBack={router.back} />
          )
        }
      </RequestGate>
    </Screen>
  );
}

function AddExpenseForm({ group }: { group: GroupDetails }) {
  const router = useRouter();
  const { expenses } = useSharingRepositories();
  const self = group.members.find((member) => member.isSelf);
  const active = group.members.filter((member) => !member.isArchived);

  const save = async (input: ExpenseInput) => {
    const expense = await expenses.create(group.id, input);
    notify('Expense added');
    // Replace the form so Back from the expense returns to the group, not the form.
    router.replace(sharingRoutes.expense(expense.id));
  };

  return (
    <ExpenseForm
      initialValues={emptyExpenseForm(
        self?.id ?? active[0]!.id,
        active.map((member) => member.id),
        toIsoDate(new Date()),
      )}
      members={group.members}
      onSave={save}
      onCancel={router.back}
      submitLabel="Save expense"
    />
  );
}

export function EditExpenseScreen({ expenseId }: { expenseId: number | null }) {
  const router = useRouter();
  const expense = useExpense(expenseId);
  const groupId = expense.state.status === 'ready' ? (expense.state.data?.groupId ?? null) : null;
  const group = useGroup(groupId);

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <RequestGate
        state={expense.state}
        onRetry={expense.retry}
        loadingLabel="Loading expense"
        errorMessage={SHARING_MESSAGES.loadExpense}
        notFound={{
          icon: 'receipt-text-remove-outline',
          title: 'Expense not found',
          message: SHARING_MESSAGES.missingExpense,
          actionLabel: 'Back',
          onAction: router.back,
        }}
      >
        {(details) => {
          if (details.group.isArchived) {
            return <ArchivedGroupMessage onBack={router.back} />;
          }
          if (group.state.status === 'loading') {
            return <LoadingView label="Loading members" />;
          }
          if (group.state.status === 'error' || group.state.data === null) {
            return (
              <MessageView
                icon="alert-circle-outline"
                tone="danger"
                title="Something went wrong"
                message={SHARING_MESSAGES.loadGroup}
                actionLabel="Try again"
                actionIcon="refresh"
                onAction={group.retry}
              />
            );
          }
          return <EditExpenseForm key={details.id} expense={details} group={group.state.data} />;
        }}
      </RequestGate>
    </Screen>
  );
}

function EditExpenseForm({ expense, group }: { expense: ExpenseDetails; group: GroupDetails }) {
  const router = useRouter();
  const { expenses } = useSharingRepositories();
  const existing = new Set([
    ...expense.payers.map((payer) => payer.person.id),
    ...expense.participants.map((participant) => participant.person.id),
  ]);

  const save = async (input: ExpenseInput) => {
    await expenses.update(expense.id, input);
    notify('Expense saved');
    router.back();
  };

  return (
    <ExpenseForm
      initialValues={toExpenseFormValues(expense)}
      members={group.members}
      existingPersonIds={existing}
      onSave={save}
      onCancel={router.back}
      submitLabel="Save changes"
    />
  );
}
