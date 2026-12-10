import { useLocalSearchParams } from 'expo-router';

import { AddBudgetScreen, currentMonth, parseMonthParam } from '@/features/expense-tracker';

export default function AddBudgetRoute() {
  const { month } = useLocalSearchParams<{ month?: string }>();
  return <AddBudgetScreen month={parseMonthParam(month) ?? currentMonth()} />;
}
