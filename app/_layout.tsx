import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { DatabaseProvider } from '@/core/database';
import { typography, useTheme } from '@/core/theme';
import { FailureScreen } from '@/core/ui';

/** Catches rendering errors anywhere below the root layout. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <FailureScreen
      title="Something went wrong"
      message="The app ran into an unexpected problem. Your saved data has not been changed."
      actionLabel="Try again"
      onAction={() => void retry()}
      diagnostics={__DEV__ ? error.message : undefined}
    />
  );
}

export default function RootLayout() {
  const { isDark, colors } = useTheme();

  return (
    <DatabaseProvider>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: colors.background },
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.textPrimary,
          headerTitleStyle: {
            fontSize: typography.sectionTitle.fontSize,
            fontWeight: typography.sectionTitle.fontWeight,
          },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="books/index" options={{ title: 'Books' }} />
        <Stack.Screen name="books/new" options={{ title: 'Add book' }} />
        <Stack.Screen name="books/[id]/index" options={{ title: '' }} />
        <Stack.Screen name="books/[id]/edit" options={{ title: 'Edit book' }} />
        <Stack.Screen name="books/[id]/progress" options={{ title: 'Update progress' }} />
        <Stack.Screen name="habits/index" options={{ title: 'Habits' }} />
        <Stack.Screen name="habits/all" options={{ title: 'All habits' }} />
        <Stack.Screen name="habits/new" options={{ title: 'New habit' }} />
        <Stack.Screen name="habits/[id]/index" options={{ title: '' }} />
        <Stack.Screen name="habits/[id]/edit" options={{ title: 'Edit habit' }} />
        <Stack.Screen name="tracker/index" options={{ title: 'Expense Tracker' }} />
        <Stack.Screen name="tracker/transactions/index" options={{ title: 'Transactions' }} />
        <Stack.Screen name="tracker/transactions/new" options={{ title: 'New transaction' }} />
        <Stack.Screen name="tracker/transactions/[id]/index" options={{ title: 'Transaction' }} />
        <Stack.Screen
          name="tracker/transactions/[id]/edit"
          options={{ title: 'Edit transaction' }}
        />
        <Stack.Screen name="tracker/categories/index" options={{ title: 'Categories' }} />
        <Stack.Screen name="tracker/categories/new" options={{ title: 'New category' }} />
        <Stack.Screen name="tracker/categories/[id]" options={{ title: 'Edit category' }} />
        <Stack.Screen name="tracker/budgets/index" options={{ title: 'Budgets' }} />
        <Stack.Screen name="tracker/budgets/new" options={{ title: 'New budget' }} />
        <Stack.Screen name="tracker/budgets/[id]" options={{ title: 'Edit budget' }} />
        <Stack.Screen name="sharing/index" options={{ title: 'Expense Sharing' }} />
        <Stack.Screen name="sharing/groups/index" options={{ title: 'Groups' }} />
        <Stack.Screen name="sharing/groups/new" options={{ title: 'New group' }} />
        <Stack.Screen name="sharing/groups/[id]/index" options={{ title: '' }} />
        <Stack.Screen name="sharing/groups/[id]/edit" options={{ title: 'Edit group' }} />
        <Stack.Screen name="sharing/groups/[id]/members" options={{ title: 'Members' }} />
        <Stack.Screen name="sharing/groups/[id]/balances" options={{ title: 'Balances' }} />
        <Stack.Screen
          name="sharing/groups/[id]/settlements/new"
          options={{ title: 'Record payment' }}
        />
        <Stack.Screen name="sharing/settlements/[id]/index" options={{ title: 'Payment' }} />
        <Stack.Screen name="sharing/settlements/[id]/edit" options={{ title: 'Edit payment' }} />
        <Stack.Screen name="sharing/groups/[id]/expenses/new" options={{ title: 'Add expense' }} />
        <Stack.Screen name="sharing/expenses/[id]/index" options={{ title: 'Expense' }} />
        <Stack.Screen name="sharing/expenses/[id]/edit" options={{ title: 'Edit expense' }} />
        <Stack.Screen name="sharing/people/index" options={{ title: 'People' }} />
        <Stack.Screen name="sharing/people/new" options={{ title: 'Add person' }} />
        <Stack.Screen name="sharing/people/[id]" options={{ title: 'Person' }} />
      </Stack>
    </DatabaseProvider>
  );
}
