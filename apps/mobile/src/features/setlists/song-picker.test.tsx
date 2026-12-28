import type { SongDetail } from '@missa/api-client';
import type { LiturgicalMoment } from '@missa/domain';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { publishLookalike } from '../../test/lookalike-songs';
import { renderApp } from '../../test/render-app';
import { SongPicker } from './song-picker';

const SONG = 'Barco Fictício, de Autor Fictício';

type Setup = NonNullable<Parameters<typeof renderApp>[1]>['setup'];

async function openPicker(
  setup: Setup,
  moment: LiturgicalMoment | null = null,
  query = 'barco ficticio',
) {
  const onPick = jest.fn<undefined, [SongDetail]>();
  const view = await renderApp(
    <SongPicker date="2026-12-06" moment={moment} onPick={onPick} onClose={jest.fn()} />,
    { setup },
  );
  if (query) await fireEvent.changeText(screen.getByLabelText('Buscar no catálogo'), query);
  return { onPick, ...view };
}

const expanded = (name: string) =>
  screen.getByRole('button', { name }).props.accessibilityState?.expanded;

describe('SongPicker with songs of the same title and artist', () => {
  it('tells them apart by key and version, in the name and on screen', async () => {
    const ids: string[] = [];
    const { onPick } = await openPicker(async (mock) => {
      ids.push(await publishLookalike(mock, { key: 'G' }));
      ids.push(await publishLookalike(mock, { key: 'C' }));
    });

    const inC = await screen.findByRole('button', { name: `Escolher ${SONG}, revisão 1, tom C` });
    expect(screen.getByRole('button', { name: `Escolher ${SONG}, revisão 1, tom G` })).toBeTruthy();
    expect(screen.getByText('Revisão 1 · tom G')).toBeTruthy();
    expect(screen.getByText('Revisão 1 · tom C')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Ver prévia/ })).toBeNull();

    await fireEvent.press(inC);

    await waitFor(() => expect(onPick).toHaveBeenCalledTimes(1));
    expect(onPick.mock.calls[0]?.[0].song.id).toBe(ids[1]);
  });

  it('numbers them and previews each chord sheet when key and version coincide', async () => {
    await openPicker(async (mock) => {
      await publishLookalike(mock, { key: 'D', lyrics: 'Primeira letra fictícia' });
      await publishLookalike(mock, { key: 'D', lyrics: 'Segunda letra fictícia' });
    });

    expect(
      await screen.findByRole('button', {
        name: `Escolher ${SONG}, revisão 1, tom D, opção 1 de 2`,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: `Escolher ${SONG}, revisão 1, tom D, opção 2 de 2` }),
    ).toBeTruthy();
    const toggle = `Ver prévia de ${SONG}, revisão 1, tom D, opção 2 de 2`;
    expect(expanded(toggle)).toBe(false);
    expect(screen.queryByLabelText(/^Prévia da cifra de/)).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: toggle }));

    expect(expanded(toggle)).toBe(true);
    // A cifra é buscada ao abrir, e só a escolhida aparece.
    const preview = within(
      screen.getByLabelText(`Prévia da cifra de ${SONG}, revisão 1, tom D, opção 2 de 2`),
    );
    // A cifra divide a letra entre palavras; o leitor de tela ouve a linha inteira.
    expect(await preview.findByLabelText(/Segunda letra fictícia/)).toBeTruthy();
    expect(screen.queryByLabelText(/Primeira letra fictícia/)).toBeNull();
  });

  it('numbers them among the suggestions, which do not say key and version', async () => {
    await openPicker(
      async (mock) => {
        // Do tempo da data (Advento), as duas sobem ao topo das sugestões.
        const seasons = ['advent'] as const;
        await publishLookalike(mock, { key: 'G', lyrics: 'Primeira letra fictícia', seasons });
        await publishLookalike(mock, { key: 'C', lyrics: 'Segunda letra fictícia', seasons });
      },
      'entrance',
      '',
    );

    expect(
      await screen.findByRole('button', { name: `Escolher ${SONG}, opção 1 de 2` }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: `Escolher ${SONG}, opção 2 de 2` })).toBeTruthy();
    await fireEvent.press(
      screen.getByRole('button', { name: `Ver prévia de ${SONG}, opção 1 de 2` }),
    );

    const preview = within(screen.getByLabelText(`Prévia da cifra de ${SONG}, opção 1 de 2`));
    expect(await preview.findByLabelText(/Primeira letra fictícia/)).toBeTruthy();
  });

  it('keeps the plain name when the title does not repeat', async () => {
    await openPicker(undefined, null, 'pao');

    expect(await screen.findByRole('button', { name: 'Escolher Pão e Vinho' })).toBeTruthy();
  });
});
