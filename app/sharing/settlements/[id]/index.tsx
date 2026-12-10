import { useLocalSearchParams } from 'expo-router';

import { SettlementDetailsScreen, parseId } from '@/features/expense-sharing';

export default function SettlementDetailsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SettlementDetailsScreen settlementId={parseId(id)} />;
}
