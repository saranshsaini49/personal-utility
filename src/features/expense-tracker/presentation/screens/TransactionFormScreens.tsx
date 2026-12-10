import { useRouter } from 'expo-router';

import { RequestGate } from '@/shared/components/RequestGate';
import { BELOW_HEADER_EDGES, Screen } from '@/shared/components/Screen';
import { toIsoDate } from '@/shared/dates';
import { notify } from '@/shared/feedback';

import { useTrackerRepositories } from '../../data/useTrackerRepositories';
import type { TransactionType } from '../../domain/models/category';
import type { TransactionInput } from '../../domain/models/transaction';
import {
  emptyTransactionForm,
  toTransactionFormValues,
} from '../../domain/validation/transactionValidation';
import { TransactionForm } from '../components/TransactionForm';
import { TRACKER_MESSAGES } from '../errors';
import { useCategories, useTransactionForEdit } from '../hooks/useTrackerQueries';
import { trackerRoutes } from '../routes';

const ADDED: Record<TransactionType, string> = { expense: 'Expense added', income: 'Income added' };

export function AddTransactionScreen({ type }: { type: TransactionType }) {
  const router = useRouter();
  const { transactions } = useTrackerRepositories();
  const { state, retry } = useCategories();

  const save = async (input: TransactionInput) => {
    const transaction = await transactions.create(input);
    notify(ADDED[input.type]);
    // Replace the form so Back from the new transaction returns to where the user started.
    router.replace(trackerRoutes.transaction(transaction.id));
  };

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <RequestGate
        state={state}
        onRetry={retry}
        loadingLabel="Loading categories"
        errorMessage={TRACKER_MESSAGES.loadCategories}
        notFound={{
          icon: 'shape-outline',
          title: 'No categories',
          message: TRACKER_MESSAGES.loadCategories,
          actionLabel: 'Back',
          onAction: router.back,
        }}
      >
        {(categories) => (
          <TransactionForm
            initialValues={emptyTransactionForm(type, toIsoDate(new Date()))}
            categories={categories}
            onSave={save}
            onCancel={router.back}
            onManageCategories={() => router.push(trackerRoutes.categories)}
            submitLabel="Save"
          />
        )}
      </RequestGate>
    </Screen>
  );
}

export function EditTransactionScreen({ transactionId }: { transactionId: number | null }) {
  const router = useRouter();
  const { transactions } = useTrackerRepositories();
  const { state, retry } = useTransactionForEdit(transactionId);

  return (
    <Screen edges={BELOW_HEADER_EDGES} padded={false}>
      <RequestGate
        state={state}
        onRetry={retry}
        loadingLabel="Loading transaction"
        errorMessage={TRACKER_MESSAGES.loadTransaction}
        notFound={{
          icon: 'receipt-text-remove-outline',
          title: 'Transaction not found',
          message: TRACKER_MESSAGES.missingTransaction,
          actionLabel: 'Back to Expense Tracker',
          onAction: () => router.dismissTo(trackerRoutes.home),
        }}
      >
        {({ transaction, categories }) => (
          <TransactionForm
            key={transaction.id}
            initialValues={toTransactionFormValues(transaction)}
            categories={categories}
            onSave={async (input) => {
              await transactions.update(transaction.id, input);
              notify('Transaction saved');
              router.back();
            }}
            onCancel={router.back}
            onManageCategories={() => router.push(trackerRoutes.categories)}
            submitLabel="Save changes"
          />
        )}
      </RequestGate>
    </Screen>
  );
}
