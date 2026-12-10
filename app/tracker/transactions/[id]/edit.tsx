import { useLocalSearchParams } from 'expo-router';

import { EditTransactionScreen } from '@/features/expense-tracker';
import { parseRouteId } from '@/shared/routeParams';

export default function EditTransactionRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditTransactionScreen transactionId={parseRouteId(id)} />;
}
