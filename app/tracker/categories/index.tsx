import { useLocalSearchParams } from 'expo-router';

import { CategoriesScreen, parseTypeParam } from '@/features/expense-tracker';

export default function CategoriesRoute() {
  const { type } = useLocalSearchParams<{ type?: string }>();
  return <CategoriesScreen initialType={parseTypeParam(type)} />;
}
