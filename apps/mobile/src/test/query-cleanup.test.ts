import { QueryClient } from '@tanstack/react-query';

describe('mobile test isolation', () => {
  const client = new QueryClient();
  const key = ['test-session'];

  afterEach(() => {
    expect(client.getQueryCache().getAll()).toHaveLength(0);
  });

  it('keeps isolation when a suite restores spies before unmounting', () => {
    client.mount();
    client.setQueryData(key, 'another session');
    jest.restoreAllMocks();
    expect(client.getQueryData(key)).toBe('another session');
    client.unmount();
  });

  it('releases the session cache and its expiration timer after the test', () => {
    client.mount();
    try {
      client.setQueryData(key, 'fixture');
      expect(client.getQueryData(key)).toBe('fixture');
    } finally {
      client.unmount();
    }
  });
});
