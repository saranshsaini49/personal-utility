import { useLocalSearchParams } from 'expo-router';

import { AddExpenseScreen, parseId } from '@/features/expense-sharing';

export default function AddExpenseRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AddExpenseScreen groupId={parseId(id)} />;
}
