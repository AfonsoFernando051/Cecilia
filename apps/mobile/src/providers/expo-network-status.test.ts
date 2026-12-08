import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from 'expo-network';
import { createExpoNetworkStatus } from './expo-network-status';

jest.mock('expo-network', () => ({
  addNetworkStateListener: jest.fn(),
  getNetworkStateAsync: jest.fn(),
}));

const settled = () => new Promise((resolve) => setImmediate(resolve));

function device(initial: NetworkState) {
  let change: (state: NetworkState) => void = () => {};
  const remove = jest.fn();
  jest.mocked(addNetworkStateListener).mockImplementation((listener) => {
    change = listener;
    return { remove };
  });
  jest.mocked(getNetworkStateAsync).mockResolvedValue(initial);
  return { change: (state: NetworkState) => change(state), remove };
}

describe('createExpoNetworkStatus', () => {
  it('assumes there is network until the device says otherwise', async () => {
    device({ isConnected: false });
    const status = createExpoNetworkStatus();
    const listener = jest.fn();
    expect(status.isOnline()).toBe(true);

    status.subscribe(listener);
    await settled();

    expect(status.isOnline()).toBe(false);
    expect(listener).toHaveBeenCalled();
  });

  it('follows the changes, including a network without internet', async () => {
    const phone = device({ isConnected: true, isInternetReachable: true });
    const status = createExpoNetworkStatus();
    const stop = status.subscribe(jest.fn());
    await settled();
    expect(status.isOnline()).toBe(true);

    phone.change({ isConnected: true, isInternetReachable: false });
    expect(status.isOnline()).toBe(false);
    phone.change({ isConnected: true, isInternetReachable: true });
    expect(status.isOnline()).toBe(true);

    stop();
    expect(phone.remove).toHaveBeenCalled();
  });

  it('keeps assuming network when the device cannot tell', async () => {
    device({});
    jest.mocked(getNetworkStateAsync).mockRejectedValue(new Error('unavailable'));
    const status = createExpoNetworkStatus();

    status.subscribe(jest.fn());
    await settled();

    expect(status.isOnline()).toBe(true);
  });
});
