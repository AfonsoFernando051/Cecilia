import { useApiMode } from '@missa/app-core';
import { screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { renderApp } from './render-app';

function Mode() {
  return <Text>{useApiMode()}</Text>;
}

it('keeps the simulated app isolated from real build settings', async () => {
  const previous = process.env.EXPO_PUBLIC_API_MODE;
  process.env.EXPO_PUBLIC_API_MODE = 'real';
  try {
    await renderApp(<Mode />);
    expect(screen.getByText('demo')).toBeTruthy();
  } finally {
    if (previous === undefined) delete process.env.EXPO_PUBLIC_API_MODE;
    else process.env.EXPO_PUBLIC_API_MODE = previous;
  }
});
