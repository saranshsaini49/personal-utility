import { useLocalSearchParams } from 'expo-router';

import { EditCategoryScreen } from '@/features/expense-tracker';
import { parseRouteId } from '@/shared/routeParams';

export default function EditCategoryRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditCategoryScreen categoryId={parseRouteId(id)} />;
}
