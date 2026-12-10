import { act, render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const SAFE_AREA_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, right: 0, bottom: 0, left: 0 },
};

/** Renders a screen inside the SafeAreaProvider that Expo Router supplies in the real app. */
export function renderScreen(ui: ReactElement) {
  return render(<SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>{ui}</SafeAreaProvider>);
}

interface PressableHost {
  props: { onClick?: (event: { nativeEvent: object; persist: () => void }) => void };
}

/**
 * Two taps delivered in the same frame, before React re-renders. This is the case a `busy`
 * button alone cannot stop. One act() wraps both, since overlapping act() calls are unsupported.
 */
export async function doubleTap(element: PressableHost) {
  const event = { nativeEvent: {}, persist: () => undefined };
  await act(async () => {
    element.props.onClick?.(event);
    element.props.onClick?.(event);
  });
}
