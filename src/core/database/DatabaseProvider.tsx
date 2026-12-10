import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useTheme } from '@/core/theme';
import { FailureScreen } from '@/core/ui';

import { initializeDatabase, type AppDatabase } from './client';
import { toInitializationError, type DatabaseInitializationError } from './errors';

type DatabaseState =
  | { status: 'loading' }
  | { status: 'ready'; database: AppDatabase }
  | { status: 'failed'; error: DatabaseInitializationError };

const DatabaseContext = createContext<AppDatabase | null>(null);

/**
 * Prepares the database, then renders children. Children are rendered only once the
 * database is open, migrated and verified. Until then, a loading or failure screen is
 * shown instead, so no screen ever runs against an unprepared database.
 */
export function DatabaseProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DatabaseState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    // initializeDatabase() shares one connection across repeated calls, so Strict Mode's
    // double effect and retries never open a second connection or migrate twice.
    initializeDatabase().then(
      (database) => active && setState({ status: 'ready', database }),
      (error: unknown) => {
        const failure = toInitializationError('unknown', error);
        reportFailure(failure);
        if (active) {
          setState({ status: 'failed', error: failure });
        }
      },
    );

    return () => {
      active = false;
    };
  }, [attempt]);

  function retry() {
    setState({ status: 'loading' });
    setAttempt((count) => count + 1);
  }

  if (state.status === 'failed') {
    return (
      <FailureScreen
        title="Your data could not be opened"
        message={
          'Close and reopen the app to try again. The app has not deleted your saved data. ' +
          'Please do not uninstall the app, because that would remove your local data.'
        }
        actionLabel="Try again"
        onAction={retry}
        diagnostics={__DEV__ ? state.error.diagnostics : undefined}
      />
    );
  }

  if (state.status === 'loading') {
    return <LoadingScreen />;
  }

  return <DatabaseContext.Provider value={state.database}>{children}</DatabaseContext.Provider>;
}

/** Returns the prepared database. Intended for repositories, not UI code. */
export function useDatabase(): AppDatabase {
  const database = useContext(DatabaseContext);
  if (!database) {
    throw new Error('useDatabase must be used within a DatabaseProvider.');
  }
  return database;
}

function LoadingScreen() {
  const { colors } = useTheme();

  return (
    <View style={[styles.loading, { backgroundColor: colors.background }]}>
      <ActivityIndicator accessibilityLabel="Preparing your data" color={colors.primary} />
    </View>
  );
}

/** Development-only. Logs the stage and technical detail, never row data. */
function reportFailure(error: DatabaseInitializationError): void {
  if (__DEV__) {
    console.error(`[database] initialization failed (${error.diagnostics})`);
  }
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
