import { useLocalSearchParams } from 'expo-router';

import { parseId, RecordSettlementScreen } from '@/features/expense-sharing';

export default function RecordSettlementRoute() {
  const { id, from, to, amount } = useLocalSearchParams<{
    id: string;
    from?: string;
    to?: string;
    amount?: string;
  }>();
  return (
    <RecordSettlementScreen
      groupId={parseId(id)}
      prefill={{
        fromPersonId: parseId(from),
        toPersonId: parseId(to),
        amountPaise: parseId(amount),
      }}
    />
  );
}
