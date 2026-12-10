import { useLocalSearchParams } from 'expo-router';

import { ExpenseDetailsScreen, parseId } from '@/features/expense-sharing';

export default function ExpenseDetailsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ExpenseDetailsScreen expenseId={parseId(id)} />;
}
