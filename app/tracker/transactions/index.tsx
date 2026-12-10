import { useLocalSearchParams } from 'expo-router';

import {
  parseMonthParam,
  parseTypeParam,
  TransactionHistoryScreen,
} from '@/features/expense-tracker';
import { parseRouteId } from '@/shared/routeParams';

export default function TransactionHistoryRoute() {
  const { month, type, category } = useLocalSearchParams<{
    month?: string;
    type?: string;
    category?: string;
  }>();
  return (
    <TransactionHistoryScreen
      initialMonth={parseMonthParam(month)}
      initialType={parseTypeParam(type)}
      initialCategoryId={parseRouteId(category)}
    />
  );
}
