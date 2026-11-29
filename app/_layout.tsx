import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { DatabaseProvider } from '@/core/database';
import { useTheme } from '@/core/theme';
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
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="books/index" options={{ title: 'Books' }} />
        <Stack.Screen name="books/new" options={{ title: 'Add book' }} />
        <Stack.Screen name="books/[id]/index" options={{ title: 'Book details' }} />
        <Stack.Screen name="books/[id]/edit" options={{ title: 'Edit book' }} />
        <Stack.Screen name="books/[id]/progress" options={{ title: 'Update progress' }} />
      </Stack>
    </DatabaseProvider>
  );
}
