import { paletteNames } from '@missa/design-tokens';
import { ptBR, pseudoMessages } from '@missa/i18n';
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useMessages } from './services';

describe('texts of the interface', () => {
  it('are in Portuguese unless the app says otherwise', async () => {
    const { result } = await renderCoreHook(() => useMessages());

    expect(result.current).toBe(ptBR);
  });

  it('come from the catalog the app chose', async () => {
    const chosen = pseudoMessages(ptBR);

    const { result } = await renderCoreHook(() => useMessages(), {
      services: { messages: chosen },
    });

    expect(result.current).toBe(chosen);
  });

  it('are in Portuguese for a component shown on its own, with no app around it', () => {
    const { result } = renderHook(() => useMessages());

    expect(result.current).toBe(ptBR);
  });

  it('names every palette of the design', () => {
    expect(paletteNames.map((name) => ptBR.profile.palettes[name])).toEqual([
      'Cecília',
      'Laranja quente',
      'Verde vivo',
      'Azul-petróleo',
      'Clássico',
    ]);
  });
});
