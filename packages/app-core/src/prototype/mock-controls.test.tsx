import { createMockApiClient } from '@missa/api-client/mock';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { MockControlsProvider, useMockControls, useMockSettings } from './mock-controls';

describe('mock controls', () => {
  it('reflects settings changes of the simulated server', () => {
    const mock = createMockApiClient({ latencyMs: 0 });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <MockControlsProvider controls={mock.controls}>{children}</MockControlsProvider>
    );
    const { result } = renderHook(
      () => ({ controls: useMockControls(), settings: useMockSettings() }),
      { wrapper },
    );

    act(() => result.current.controls.set({ offline: true }));

    expect(result.current.settings.offline).toBe(true);
  });

  it('requires the provider', () => {
    expect(() => renderHook(useMockControls)).toThrow('MockControlsProvider ausente');
  });
});
