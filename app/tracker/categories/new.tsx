import { useLocalSearchParams } from 'expo-router';

import { AddCategoryScreen, parseTypeParam } from '@/features/expense-tracker';

export default function AddCategoryRoute() {
  const { type } = useLocalSearchParams<{ type?: string }>();
  return <AddCategoryScreen type={parseTypeParam(type) ?? 'expense'} />;
}
