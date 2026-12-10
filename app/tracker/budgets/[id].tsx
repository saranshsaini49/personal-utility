import { useLocalSearchParams } from 'expo-router';

import { EditBudgetScreen } from '@/features/expense-tracker';
import { parseRouteId } from '@/shared/routeParams';

export default function EditBudgetRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditBudgetScreen budgetId={parseRouteId(id)} />;
}
