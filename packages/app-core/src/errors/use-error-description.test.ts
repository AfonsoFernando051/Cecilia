import { ApiError } from '@missa/api-client';
import { describe, expect, it } from 'vitest';
import { realServices } from '../test/real-services';
import { renderCoreHook } from '../test/render-core-hook';
import { useErrorDescription } from './use-error-description';

const offline = new ApiError('network');

describe('useErrorDescription', () => {
  it('reminds that downloads still work in the demonstration', async () => {
    const { result } = await renderCoreHook(() => useErrorDescription(offline));

    expect(result.current.message).toMatch(/Repertórios baixados/);
  });

  it('does not promise downloads in real mode, where there are none yet', async () => {
    const { result } = await renderCoreHook(() => useErrorDescription(offline), {
      userId: null,
      services: realServices({ me: async () => null }).services,
    });

    expect(result.current).toEqual({
      kind: 'offline',
      title: 'Sem conexão',
      message: 'Verifique a internet e tente de novo.',
    });
  });
});
