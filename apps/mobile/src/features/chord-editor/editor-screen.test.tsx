import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { scrollingContent } from '../../test/scrolling-content';
import { ChordEditorScreen } from './editor-screen';

const write = (source: string) =>
  fireEvent.changeText(screen.getByLabelText('Cifra em ChordPro'), source);
const submit = () => fireEvent.press(screen.getByRole('button', { name: 'Enviar para moderação' }));

describe('ChordEditorScreen artists', () => {
  it('starts with one artist field and adds and removes others', async () => {
    await renderApp(<ChordEditorScreen />);
    expect(screen.queryByLabelText('Remover artista 1')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Adicionar artista'));
    await fireEvent.changeText(screen.getByLabelText('Artista ou autor 2'), 'Coro de Teste');
    await fireEvent.press(screen.getByLabelText('Remover artista 1'));

    expect(screen.queryByLabelText('Artista ou autor 2')).toBeNull();
    expect(screen.getByLabelText('Artista ou autor').props.value).toBe('Coro de Teste');
  });

  it('allows no more than five artists', async () => {
    await renderApp(<ChordEditorScreen />);

    for (let added = 1; added < 5; added += 1) {
      await fireEvent.press(screen.getByLabelText('Adicionar artista'));
    }

    expect(screen.getByLabelText('Artista ou autor 5')).toBeTruthy();
    expect(screen.queryByLabelText('Adicionar artista')).toBeNull();
  });

  it('suggests the registered artists and fills the field with the chosen one', async () => {
    await renderApp(<ChordEditorScreen />);

    await fireEvent.changeText(screen.getByLabelText('Artista ou autor'), 'coro');
    await fireEvent.press(await screen.findByLabelText('Usar artista Coro Exemplo (fictício)'));

    expect(screen.getByLabelText('Artista ou autor').props.value).toBe('Coro Exemplo (fictício)');
    expect(screen.queryByLabelText(/^Usar artista/)).toBeNull();
  });

  it('sends every artist filled in', async () => {
    const { mock } = await renderApp(<ChordEditorScreen />);
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Canção Nova');
    await fireEvent.changeText(screen.getByLabelText('Artista ou autor'), 'Autor fictício');
    await fireEvent.press(screen.getByLabelText('Adicionar artista'));
    await fireEvent.changeText(screen.getByLabelText('Artista ou autor 2'), 'Dupla Nova');
    await write('[G]Letra fictícia');
    await fireEvent(
      screen.getByLabelText('Declaro que tenho autorização para compartilhar'),
      'valueChange',
      true,
    );

    await submit();

    expect(await screen.findByText(/Envio registrado/)).toBeTruthy();
    await mock.controls.signInAs('user-carla');
    expect(JSON.stringify(await mock.client.moderation.queue())).toContain(
      'Autor fictício / Dupla Nova',
    );
  });
});

describe('ChordEditorScreen', () => {
  it('previews the sheet and lists problems by line', async () => {
    await renderApp(<ChordEditorScreen />);

    await write('{soc}\n[D]Uma letra\n[C aberto');

    expect(screen.getByLabelText('D, Uma letra')).toBeTruthy();
    expect(screen.getByText(/Linha 1: seção aberta/)).toBeTruthy();
    expect(screen.getByText(/Linha 3: colchete/)).toBeTruthy();
  });

  it('blocks incomplete submissions', async () => {
    await renderApp(<ChordEditorScreen />);

    await submit();

    expect(screen.getByText('Informe o título.')).toBeTruthy();
    expect(screen.getByText('Escreva a cifra.')).toBeTruthy();
    expect(screen.getByText('Confirme a autorização para enviar.')).toBeTruthy();
  });

  it('submits for moderation and opens the pending song', async () => {
    const { mock } = await renderApp(<ChordEditorScreen />);
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Canção Nova');
    await fireEvent.changeText(screen.getByLabelText('Artista ou autor'), 'Autor fictício');
    await write('[G]Letra fictícia');
    await fireEvent(
      screen.getByLabelText('Declaro que tenho autorização para compartilhar'),
      'valueChange',
      true,
    );

    await submit();

    expect(await screen.findByText(/aguarda moderação/)).toBeTruthy();
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith(expect.stringMatching(/^\/songs\//)),
    );
    const [path] = router.replace.mock.calls.at(-1) as [string];
    const id = path.split('/').pop() ?? '';
    expect((await mock.client.songs.get(id)).song.status).toBe('pending');
  });
});

describe('after sending a new song', () => {
  const send = async () => {
    const app = await renderApp(<ChordEditorScreen />);
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Canção Nova');
    await fireEvent.changeText(screen.getByLabelText('Artista ou autor'), 'Autor fictício');
    await write('[G]Letra fictícia');
    await fireEvent(
      screen.getByLabelText('Declaro que tenho autorização para compartilhar'),
      'valueChange',
      true,
    );
    await submit();
    await screen.findByText(/aguarda moderação/);
    return app;
  };
  const sendButton = () => screen.getByRole('button', { name: 'Enviar para moderação' });

  it('confirms where it stays in sight, outside the scrolling content', async () => {
    await send();

    expect(scrollingContent()).not.toContain('Envio registrado: aguarda moderação.');
  });

  it('does not send the same song twice', async () => {
    await send();

    expect(sendButton().props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('can send again once something changes', async () => {
    await send();

    await write('[G]Outra letra fictícia');

    expect(sendButton().props.accessibilityState).toMatchObject({ disabled: false });
    expect(screen.queryByText(/aguarda moderação/)).toBeNull();
  });
});

describe('categories of a new song', () => {
  it('offers them as optional, and sends the marked ones with the song', async () => {
    const { mock } = await renderApp(<ChordEditorScreen />);
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Canção Nova');
    await fireEvent.changeText(screen.getByLabelText('Artista ou autor'), 'Autor fictício');
    await write('[G]Letra fictícia');
    await fireEvent(
      screen.getByLabelText('Declaro que tenho autorização para compartilhar'),
      'valueChange',
      true,
    );
    expect(screen.getByText(/É opcional/)).toBeTruthy();

    await fireEvent(screen.getByLabelText('Adoração'), 'valueChange', true);
    await fireEvent(screen.getByLabelText('Espírito Santo'), 'valueChange', true);
    await submit();

    await screen.findByText(/aguarda moderação/);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver envio' }));
    const [path] = router.push.mock.calls.at(-1) as [string];
    const sent = await mock.client.songs.get(path.split('/').pop() ?? '');
    expect(sent.song.tags.themes).toEqual(['adoration', 'holy_spirit']);
  });
});

describe('Resenha/Fraternidade category of a new song', () => {
  const marked = (label: string) => screen.getByLabelText(label).props.value as boolean;

  it('replaces the other categories, hides moments and seasons, and is what is sent (BR29)', async () => {
    const { mock } = await renderApp(<ChordEditorScreen />);
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Canção Nova');
    await fireEvent.changeText(screen.getByLabelText('Artista ou autor'), 'Autor fictício');
    await write('[G]Letra fictícia');
    await fireEvent(
      screen.getByLabelText('Declaro que tenho autorização para compartilhar'),
      'valueChange',
      true,
    );
    await fireEvent(screen.getByLabelText('Missa'), 'valueChange', true);
    await fireEvent(screen.getByLabelText('Entrada'), 'valueChange', true);
    await fireEvent(screen.getByLabelText('Adoração'), 'valueChange', true);

    await fireEvent(screen.getByLabelText('Resenha/Fraternidade'), 'valueChange', true);

    expect(marked('Missa')).toBe(false);
    expect(marked('Adoração')).toBe(false);
    expect(screen.queryByLabelText('Entrada')).toBeNull();
    await submit();
    await screen.findByText(/aguarda moderação/);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver envio' }));
    const [path] = router.push.mock.calls.at(-1) as [string];
    const sent = await mock.client.songs.get(path.split('/').pop() ?? '');
    expect(sent.song.tags).toMatchObject({ moments: [], seasons: [], themes: ['fellowship'] });
  });

  it('offers the genres only in Resenha/Fraternidade, and drops them with it (BR83)', async () => {
    await renderApp(<ChordEditorScreen />);
    await fireEvent(screen.getByLabelText('Missa'), 'valueChange', true);
    expect(screen.queryByLabelText('Rock')).toBeNull();

    await fireEvent(screen.getByLabelText('Resenha/Fraternidade'), 'valueChange', true);
    await fireEvent(screen.getByLabelText('Rock'), 'valueChange', true);
    expect(marked('Rock')).toBe(true);

    await fireEvent(screen.getByLabelText('Adoração'), 'valueChange', true);
    expect(screen.queryByLabelText('Rock')).toBeNull();
    await fireEvent(screen.getByLabelText('Resenha/Fraternidade'), 'valueChange', true);
    expect(marked('Rock')).toBe(false);
  });

  it('is unmarked when another category is marked', async () => {
    await renderApp(<ChordEditorScreen />);
    await fireEvent(screen.getByLabelText('Resenha/Fraternidade'), 'valueChange', true);

    await fireEvent(screen.getByLabelText('Adoração'), 'valueChange', true);

    expect(marked('Resenha/Fraternidade')).toBe(false);
    expect(marked('Adoração')).toBe(true);
  });
});

describe('moments and seasons of a new song', () => {
  it('only appear once the Mass category is marked, and are dropped when it is unmarked', async () => {
    const { mock } = await renderApp(<ChordEditorScreen />);
    expect(screen.queryByLabelText('Quaresma')).toBeNull();
    expect(screen.queryByLabelText('Entrada')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Canção Nova');
    await fireEvent.changeText(screen.getByLabelText('Artista ou autor'), 'Autor fictício');
    await write('[G]Letra fictícia');
    await fireEvent(
      screen.getByLabelText('Declaro que tenho autorização para compartilhar'),
      'valueChange',
      true,
    );

    await fireEvent(screen.getByLabelText('Missa'), 'valueChange', true);
    await fireEvent(screen.getByLabelText('Quaresma'), 'valueChange', true);
    await fireEvent(screen.getByLabelText('Entrada'), 'valueChange', true);
    await fireEvent(screen.getByLabelText('Missa'), 'valueChange', false);
    expect(screen.queryByLabelText('Quaresma')).toBeNull();
    await fireEvent(screen.getByLabelText('Adoração'), 'valueChange', true);
    await submit();

    await screen.findByText(/aguarda moderação/);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver envio' }));
    const [path] = router.push.mock.calls.at(-1) as [string];
    const sent = await mock.client.songs.get(path.split('/').pop() ?? '');
    expect(sent.song.tags).toMatchObject({ moments: [], seasons: [], themes: ['adoration'] });
  });

  it('sends the marked ones with the song and says what marking none means', async () => {
    const { mock } = await renderApp(<ChordEditorScreen />);
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Canção Nova');
    await fireEvent.changeText(screen.getByLabelText('Artista ou autor'), 'Autor fictício');
    await write('[G]Letra fictícia');
    await fireEvent(
      screen.getByLabelText('Declaro que tenho autorização para compartilhar'),
      'valueChange',
      true,
    );
    await fireEvent(screen.getByLabelText('Missa'), 'valueChange', true);
    expect(screen.getByText(/vale para qualquer tempo/)).toBeTruthy();

    await fireEvent(screen.getByLabelText('Quaresma'), 'valueChange', true);
    await submit();

    await screen.findByText(/aguarda moderação/);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver envio' }));
    const [path] = router.push.mock.calls.at(-1) as [string];
    const sent = await mock.client.songs.get(path.split('/').pop() ?? '');
    expect(sent.song.tags.seasons).toEqual(['lent']);
  });
});

describe('links of a new song', () => {
  const video = 'https://youtu.be/abcDEF12_-3';
  const fill = async (field: string, link: string) => {
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Canção Nova');
    await fireEvent.changeText(screen.getByLabelText('Artista ou autor'), 'Autor fictício');
    await write('[G]Letra fictícia');
    await fireEvent(
      screen.getByLabelText('Declaro que tenho autorização para compartilhar'),
      'valueChange',
      true,
    );
    await fireEvent.changeText(screen.getByLabelText(field), link);
    await submit();
  };

  it('sends them with the song', async () => {
    const { mock } = await renderApp(<ChordEditorScreen />);

    await fill('Link do YouTube (opcional)', video);

    await screen.findByText(/aguarda moderação/);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver envio' }));
    const [path] = router.push.mock.calls.at(-1) as [string];
    const sent = await mock.client.songs.get(path.split('/').pop() ?? '');
    expect(sent.song.links).toEqual({ youtube: video, spotify: null });
  });

  it('says what each field accepts', async () => {
    await renderApp(<ChordEditorScreen />);

    await fill('Link do Spotify (opcional)', video);

    expect(screen.getByText('Use um link https de faixa do Spotify.')).toBeTruthy();
    expect(screen.queryByText(/aguarda moderação/)).toBeNull();
  });
});

describe('sending a version of another song (BR58)', () => {
  it('finds the principal by the title and sends the song as its version', async () => {
    const { mock } = await renderApp(<ChordEditorScreen />);
    await fireEvent.changeText(screen.getByLabelText('Título'), 'Gratidão');
    await fireEvent.changeText(screen.getByLabelText('Artista ou autor'), 'Autor fictício');
    await write('[G]Letra fictícia');
    await fireEvent(
      screen.getByLabelText('Declaro que tenho autorização para compartilhar'),
      'valueChange',
      true,
    );

    await fireEvent.press(screen.getByRole('button', { name: /^Esta música é/ }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Versão de outra música' }));
    await submit();
    expect(
      await screen.findByText('Escolha a música principal ou marque esta como principal.'),
    ).toBeTruthy();

    await fireEvent.press(
      await screen.findByRole('button', { name: 'Gratidão, Coro Exemplo (fictício)' }),
    );
    expect(screen.getByText('Versão de Gratidão, de Coro Exemplo (fictício)')).toBeTruthy();
    await submit();

    expect(await screen.findByText(/Envio registrado/)).toBeTruthy();
    const path = String(jest.mocked(router.replace).mock.calls.at(-1)?.[0]);
    const sent = await mock.client.songs.get(path.replace('/songs/', ''));
    // A escolhida já era versão: a nova fica com a principal dela.
    expect(sent.song.versionOf).toMatchObject({
      kind: 'complete',
      main: { id: 'song-gratitude' },
    });
  });
});
