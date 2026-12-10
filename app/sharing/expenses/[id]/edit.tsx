import { useLocalSearchParams } from 'expo-router';

import { EditExpenseScreen, parseId } from '@/features/expense-sharing';

export default function EditExpenseRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditExpenseScreen expenseId={parseId(id)} />;
}
