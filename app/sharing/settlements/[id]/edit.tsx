import { useLocalSearchParams } from 'expo-router';

import { EditSettlementScreen, parseId } from '@/features/expense-sharing';

export default function EditSettlementRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditSettlementScreen settlementId={parseId(id)} />;
}
