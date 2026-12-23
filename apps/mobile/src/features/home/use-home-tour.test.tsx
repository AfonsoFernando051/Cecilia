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

const LEGACY = '@app:onboarding:home:v1';
/** O tour é de cada conta: num aparelho compartilhado, a conta nova também o vê. */
const key = (accountId: string) => `${LEGACY}:${accountId}`;

function renderTour(accountId = 'ana') {
  return renderHook(() => useHomeTour(useRef<ScrollViewInstance>(null), accountId));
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
  expect(await AsyncStorage.getItem(key('ana'))).toBe('seen');
});

it('only starts on explicit replay after the version has been seen', async () => {
  await AsyncStorage.setItem(key('ana'), 'seen');
  const tour = await renderTour();
  await act(() => {
    tour.result.current.layoutMinistry();
    tour.result.current.layoutSearch();
  });
  expect(mockStart).not.toHaveBeenCalled();
  await act(() => tour.result.current.replay());
  await waitFor(() => expect(mockStart).toHaveBeenCalledTimes(1));
});

it('starts for another account on the same device', async () => {
  await AsyncStorage.setItem(key('ana'), 'seen');
  const tour = await renderTour('bruno');
  await act(() => {
    tour.result.current.layoutMinistry();
    tour.result.current.layoutSearch();
  });

  await waitFor(() => expect(mockStart).toHaveBeenCalledTimes(1));
});

it('gives the mark of the device, from before tours were per account, to the first account', async () => {
  await AsyncStorage.setItem(LEGACY, 'seen');
  const tour = await renderTour();
  await act(() => {
    tour.result.current.layoutMinistry();
    tour.result.current.layoutSearch();
  });

  await waitFor(async () => expect(await AsyncStorage.getItem(key('ana'))).toBe('seen'));
  expect(mockStart).not.toHaveBeenCalled();
  expect(await AsyncStorage.getItem(LEGACY)).toBeNull();
});
