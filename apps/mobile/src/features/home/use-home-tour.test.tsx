import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useRef } from 'react';
import type { ScrollViewInstance } from 'react-native';
import { useHomeTour } from './use-home-tour';

const mockStart = jest.fn(async () => {});
const mockEvents = {
  on: jest.fn(),
  off: jest.fn(),
};
jest.mock('react-native-copilot', () => ({
  useCopilot: () => ({ start: mockStart, copilotEvents: mockEvents }),
}));

function renderTour() {
  return renderHook(() => useHomeTour(useRef<ScrollViewInstance>(null)));
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

it('waits for both layouts and records stop only once', async () => {
  const tour = await renderTour();
  await act(() => tour.result.current.layoutMinistry());
  expect(mockStart).not.toHaveBeenCalled();
  await act(() => tour.result.current.layoutSearch());
  await waitFor(() => expect(mockStart).toHaveBeenCalledTimes(1));

  const stop = mockEvents.on.mock.calls.find(([name]) => name === 'stop')?.[1];
  expect(stop).toBeDefined();
  await act(() => {
    stop();
    stop();
  });
  expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
  expect(await AsyncStorage.getItem('@app:onboarding:home:v1')).toBe('seen');
});

it('only starts on explicit replay after the version has been seen', async () => {
  await AsyncStorage.setItem('@app:onboarding:home:v1', 'seen');
  const tour = await renderTour();
  await act(() => {
    tour.result.current.layoutMinistry();
    tour.result.current.layoutSearch();
  });
  expect(mockStart).not.toHaveBeenCalled();
  await act(() => tour.result.current.replay());
  await waitFor(() => expect(mockStart).toHaveBeenCalledTimes(1));
});
