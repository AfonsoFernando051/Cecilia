import type { SongDetail } from '@missa/api-client';
import type { LiturgicalMoment } from '@missa/domain';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '../../components/ui/button';
import { publishLookalike } from '../../test/lookalike-songs';
import { renderApp, type RenderAppOptions } from '../../test/render-app';
import { SongPicker } from './song-picker';

const SONG = 'Barco Fictício, de Autor Fictício';

async function openPicker(
  setup: RenderAppOptions,
  moment: LiturgicalMoment | null = null,
  query = 'barco ficticio',
) {
  const user = userEvent.setup();
  const onPick = vi.fn<(detail: SongDetail) => void>();
  const view = await renderApp(
    <SongPicker
      date="2026-12-06"
      moment={moment}
      trigger={<Button>Adicionar música</Button>}
      onPick={onPick}
    />,
    setup,
  );
  await user.click(screen.getByRole('button', { name: 'Adicionar música' }));
  const dialog = await screen.findByRole('dialog');
  if (query) await user.type(within(dialog).getByLabelText('Buscar no catálogo'), query);
  return { user, dialog, onPick, ...view };
}

describe('SongPicker with songs of the same title and artist', () => {
  it('tells them apart by key and version, in the name and on screen', async () => {
    const ids: string[] = [];
    const { user, dialog, onPick } = await openPicker({
      setup: async (mock) => {
        ids.push(await publishLookalike(mock, { key: 'G' }));
        ids.push(await publishLookalike(mock, { key: 'C' }));
      },
    });

    const inC = await within(dialog).findByRole('button', {
      name: `Escolher ${SONG}, revisão 1, tom C`,
    });
    expect(within(dialog).getByRole('button', { name: `Escolher ${SONG}, revisão 1, tom G` }));
    expect(within(dialog).getByText('Revisão 1 · tom G')).toBeTruthy();
    expect(within(dialog).getByText('Revisão 1 · tom C')).toBeTruthy();
    expect(within(dialog).queryByRole('button', { name: /Ver prévia/ })).toBeNull();

    await user.click(inC);

    await waitFor(() => expect(onPick).toHaveBeenCalledTimes(1));
    expect(onPick.mock.calls[0]?.[0].song.id).toBe(ids[1]);
  });

  it('numbers them and previews each chord sheet when key and version coincide', async () => {
    const { user, dialog } = await openPicker({
      setup: async (mock) => {
        await publishLookalike(mock, { key: 'D', lyrics: 'Primeira letra fictícia' });
        await publishLookalike(mock, { key: 'D', lyrics: 'Segunda letra fictícia' });
      },
    });

    expect(
      await within(dialog).findByRole('button', {
        name: `Escolher ${SONG}, revisão 1, tom D, opção 1 de 2`,
      }),
    ).toBeTruthy();
    expect(
      within(dialog).getByRole('button', {
        name: `Escolher ${SONG}, revisão 1, tom D, opção 2 de 2`,
      }),
    ).toBeTruthy();
    const second = within(dialog).getByRole('button', {
      name: `Ver prévia de ${SONG}, revisão 1, tom D, opção 2 de 2`,
    });
    expect(second.getAttribute('aria-expanded')).toBe('false');

    await user.click(second);

    expect(second.getAttribute('aria-expanded')).toBe('true');
    const preview = within(dialog).getByRole('region', {
      name: `Prévia da cifra de ${SONG}, revisão 1, tom D, opção 2 de 2`,
    });
    // A cifra é buscada ao abrir; ela divide a letra entre acordes, e o texto da região mostra qual é.
    await waitFor(() => expect(preview.textContent).toMatch(/Segunda letra fictícia/));
    expect(dialog.textContent).not.toMatch(/Primeira letra fictícia/);
  });

  it('numbers them among the suggestions, which do not say key and version', async () => {
    const { user, dialog } = await openPicker(
      {
        setup: async (mock) => {
          // Do tempo da data (Advento), as duas sobem ao topo das sugestões.
          const seasons = ['advent'] as const;
          await publishLookalike(mock, { key: 'G', lyrics: 'Primeira letra fictícia', seasons });
          await publishLookalike(mock, { key: 'C', lyrics: 'Segunda letra fictícia', seasons });
        },
      },
      'entrance',
      '',
    );
    const suggestions = within(await within(dialog).findByRole('region', { name: 'Sugestões' }));

    expect(
      await suggestions.findByRole('button', { name: `Escolher ${SONG}, opção 1 de 2` }),
    ).toBeTruthy();
    expect(
      suggestions.getByRole('button', { name: `Escolher ${SONG}, opção 2 de 2` }),
    ).toBeTruthy();
    await user.click(
      suggestions.getByRole('button', { name: `Ver prévia de ${SONG}, opção 1 de 2` }),
    );

    const preview = suggestions.getByRole('region', {
      name: `Prévia da cifra de ${SONG}, opção 1 de 2`,
    });
    await waitFor(() => expect(preview.textContent).toMatch(/Primeira letra fictícia/));
  });
});
