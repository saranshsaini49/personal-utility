import { Alert, Platform, ToastAndroid } from 'react-native';

/**
 * Brief, non-blocking confirmation that an action succeeded ("Book added").
 * Uses the native Android toast. Errors are shown inline on the screen instead,
 * because toasts disappear before they can be read.
 */
export function notify(message: string): void {
  if (Platform.OS === 'android') {
    ToastAndroid.show(message, ToastAndroid.SHORT);
  }
}

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
}

/** Native confirmation for an important but non-destructive action, e.g. recording a payment. */
export function confirmAction({ title, message, confirmLabel, onConfirm }: ConfirmOptions): void {
  Alert.alert(
    title,
    message,
    [
      { text: 'Cancel', style: 'cancel' },
      { text: confirmLabel, onPress: onConfirm },
    ],
    { cancelable: true },
  );
}

interface ConfirmDestructiveOptions {
  title: string;
  message: string;
  /** Label of the destructive button, e.g. "Delete". */
  confirmLabel: string;
  onConfirm: () => void;
}

/**
 * Native confirmation dialog for irreversible actions only. Cancel is listed first and
 * tapping outside the dialog cancels, so nothing is destroyed by accident.
 * Harmless actions must not ask for confirmation.
 */
export function confirmDestructive({
  title,
  message,
  confirmLabel,
  onConfirm,
}: ConfirmDestructiveOptions): void {
  Alert.alert(
    title,
    message,
    [
      { text: 'Cancel', style: 'cancel' },
      { text: confirmLabel, style: 'destructive', onPress: onConfirm },
    ],
    { cancelable: true },
  );
}

/**
 * Development-only diagnostics for a failed operation. Queries are parameterized, so
 * SQLite messages carry constraint and column names, never the user's data.
 */
export function reportDevError(context: string, error: unknown): void {
  if (__DEV__) {
    console.warn(`[${context}] ${error instanceof Error ? error.message : 'unknown error'}`);
  }
}
