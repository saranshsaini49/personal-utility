import { render, screen } from '@testing-library/react-native';

import HomeScreen from '../../app/index';
import appConfig from '../../app.json';

// Constants.expoConfig is not populated under Jest, so provide the real app.json values.
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: require('../../app.json').expo },
}));

describe('HomeScreen', () => {
  it('shows the application name and a welcome message', async () => {
    await render(<HomeScreen />);

    expect(appConfig.expo.name).toBe('Personal Utility');
    expect(screen.getByRole('header')).toHaveTextContent('Personal Utility');
    expect(screen.getByText(/welcome/i)).toBeOnTheScreen();
  });
});
