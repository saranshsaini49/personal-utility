import { useLocalSearchParams } from 'expo-router';

import { AddTransactionScreen, parseTypeParam } from '@/features/expense-tracker';

export default function AddTransactionRoute() {
  const { type } = useLocalSearchParams<{ type?: string }>();
  return <AddTransactionScreen type={parseTypeParam(type) ?? 'expense'} />;
}
