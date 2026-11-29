import { fireEvent, render, screen } from '@testing-library/react-native';

import { ErrorBoundary } from '../../app/_layout';

describe('root ErrorBoundary', () => {
  afterEach(() => {
    Object.assign(globalThis, { __DEV__: true });
  });

  it('shows a safe message without the raw error in release builds, and can retry', async () => {
    Object.assign(globalThis, { __DEV__: false });
    const retry = jest.fn().mockResolvedValue(undefined);

    await render(<ErrorBoundary error={new Error('SQLITE: secret detail')} retry={retry} />);

    expect(screen.getByText('Something went wrong')).toBeOnTheScreen();
    expect(screen.queryByText(/secret detail/)).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('shows the error message in development', async () => {
    await render(<ErrorBoundary error={new Error('boom')} retry={jest.fn()} />);

    expect(screen.getByText('boom')).toBeOnTheScreen();
  });
});
