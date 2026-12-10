import { useLocalSearchParams } from 'expo-router';

import { TransactionDetailsScreen } from '@/features/expense-tracker';
import { parseRouteId } from '@/shared/routeParams';

export default function TransactionDetailsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TransactionDetailsScreen transactionId={parseRouteId(id)} />;
}
