import { useLocalSearchParams } from 'expo-router';

import { BudgetsScreen, parseMonthParam } from '@/features/expense-tracker';

export default function BudgetsRoute() {
  const { month } = useLocalSearchParams<{ month?: string }>();
  return <BudgetsScreen initialMonth={parseMonthParam(month)} />;
}
