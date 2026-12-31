import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { ChordEditorScreen } from './editor-screen';

const editor = () => screen.findByLabelText('Cifra em ChordPro');
const write = async (source: string) =>
  fireEvent.change(await editor(), { target: { value: source } });
const submit = () => screen.getByRole('button', { name: 'Enviar para moderação' });

async function fillRequired(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Título'), 'Canção Nova');
  await user.type(screen.getByLabelText('Artista ou autor'), 'Autor fictício');
  await user.click(screen.getByRole('checkbox', { name: /Declaro que tenho autorização/ }));
}

describe('ChordEditorScreen', () => {
  describe('artists', () => {
    it('starts with one artist field and adds and removes others', async () => {
      const user = userEvent.setup();
      await renderApp(<ChordEditorScreen />);
      expect(screen.queryByRole('button', { name: 'Remover artista 1' })).toBeNull();

      await user.click(screen.getByRole('button', { name: 'Adicionar artista' }));
      await user.type(screen.getByLabelText('Artista ou autor 2'), 'Coro de Teste');
      expect(screen.getByRole('button', { name: 'Remover artista 1' })).toBeTruthy();

      await user.click(screen.getByRole('button', { name: 'Remover artista 1' }));

      expect(screen.queryByLabelText('Artista ou autor 2')).toBeNull();
      expect((screen.getByLabelText('Artista ou autor') as HTMLInputElement).value).toBe(
        'Coro de Teste',
      );
    });

    it('allows no more than five artists', async () => {
      const user = userEvent.setup();
      await renderApp(<ChordEditorScreen />);

      for (let added = 1; added < 5; added += 1) {
        await user.click(screen.getByRole('button', { name: 'Adicionar artista' }));
      }

      expect(screen.getByLabelText('Artista ou autor 5')).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Adicionar artista' })).toBeNull();
    });

    it('suggests the artists already registered while typing', async () => {
      const user = userEvent.setup();
      await renderApp(<ChordEditorScreen />);

      await user.type(screen.getByLabelText('Artista ou autor'), 'coro');

      await waitFor(() => {
        const options = [...document.querySelectorAll('datalist option')];
        expect(options.map((option) => option.getAttribute('value'))).toEqual([
          'Coro Exemplo (fictício)',
        ]);
      });
    });

    it('sends every artist filled in and asks for at least one', async () => {
      const user = userEvent.setup();
      const { mock } = await renderApp(<ChordEditorScreen />);
      await user.type(screen.getByLabelText('Título'), 'Canção Nova');
      await user.click(screen.getByRole('checkbox', { name: /Declaro que tenho autorização/ }));
      await write('[G]Letra fictícia');
      await user.click(submit());
      expect(await screen.findByText('Informe o artista ou autor.')).toBeTruthy();

      await user.type(screen.getByLabelText('Artista ou autor'), 'Autor fictício');
      await user.click(screen.getByRole('button', { name: 'Adicionar artista' }));
      await user.type(screen.getByLabelText('Artista ou autor 2'), 'Coro Exemplo (fictício)');
      await user.click(submit());

      await screen.findByText(/Envio registrado/);
      await mock.controls.signInAs(MOCK_IDS.users.carla);
      const queue = await mock.client.moderation.queue();
      expect(JSON.stringify(queue)).toContain('Autor fictício / Coro Exemplo (fictício)');
    });
  });

  it('previews the chord sheet while typing', async () => {
    await renderApp(<ChordEditorScreen />);

    await write('[D]Uma letra [A]fictícia');

    expect(screen.getByRole('group', { name: 'D, Uma letra, A, fictícia' })).toBeTruthy();
  });

  it('transposes the preview from the chosen original key', async () => {
    const user = userEvent.setup();
    await renderApp(<ChordEditorScreen />);
    await write('[D]texto');
    await user.selectOptions(screen.getByLabelText('Tom original'), 'D');

    await user.selectOptions(screen.getByLabelText('Tom da prévia'), 'E');

    // "E" também é opção dos seletores de tom: conferir pela linha da cifra.
    expect(screen.getByRole('group', { name: 'E, texto' })).toBeTruthy();
  });

  it('lists problems with their line numbers', async () => {
    await renderApp(<ChordEditorScreen />);

    await write('[D]ok\n[xyz]estranho\n[C aberto');

    expect(screen.getByText(/Linha 2: acorde não reconhecido/)).toBeTruthy();
    expect(screen.getByText(/Linha 3: colchete de acorde aberto/)).toBeTruthy();
  });

  it('orders the problems by line', async () => {
    await renderApp(<ChordEditorScreen />);

    await write('{soc}\n[D]ok\n[C aberto');

    const items = screen.getAllByRole('listitem').map((item) => item.textContent);
    expect(items.map((text) => text?.slice(0, 7))).toEqual(['Linha 1', 'Linha 3']);
  });

  it('blocks submission with errors or without the rights declaration', async () => {
    const user = userEvent.setup();
    await renderApp(<ChordEditorScreen />);

    await write('[C aberto');
    await user.click(submit());

    expect(screen.getByText('Informe o título.')).toBeTruthy();
    expect(screen.getByText('Corrija os erros da cifra antes de enviar.')).toBeTruthy();
    expect(screen.getByText('Confirme a autorização para enviar.')).toBeTruthy();
  });

  it('submits for moderation and opens the pending song', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ChordEditorScreen />);
    await fillRequired(user);
    await write('[G]Letra fictícia');

    await user.click(submit());

    expect(await screen.findByText(/aguarda moderação/)).toBeTruthy();
    const link = screen.getByRole('link', { name: 'Ver envio' });
    const href = link.getAttribute('href') ?? '';
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith(href));
    const id = href.split('/').pop() ?? '';
    expect((await mock.client.songs.get(id)).song.status).toBe('pending');
  });
});

describe('after sending a new song', () => {
  const send = async () => {
    const user = userEvent.setup();
    await renderApp(<ChordEditorScreen />);
    await write('[D]Letra fictícia');
    await fillRequired(user);
    await user.click(submit());
    await screen.findByText(/Envio registrado/);
  };

  it('does not send the same song twice', async () => {
    await send();

    expect(submit()).toHaveProperty('disabled', true);
  });

  it('can send again once something changes', async () => {
    await send();

    await write('[D]Outra letra fictícia');

    expect(submit()).toHaveProperty('disabled', false);
    expect(screen.queryByText(/Envio registrado/)).toBeNull();
  });
});

describe('categories of a new song', () => {
  it('offers them as optional, and sends the marked ones with the song', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ChordEditorScreen />);
    await write('[D]Letra fictícia');
    await fillRequired(user);

    const group = screen.getByRole('group', { name: 'Categorias' });
    expect(group.textContent).toContain('É opcional');
    await user.click(within(group).getByRole('checkbox', { name: 'Adoração' }));
    await user.click(within(group).getByRole('checkbox', { name: 'Espírito Santo' }));
    await user.click(submit());

    await screen.findByText(/Envio registrado/);
    const href = screen.getByRole('link', { name: 'Ver envio' }).getAttribute('href') ?? '';
    expect((await mock.client.songs.get(href.replace('/songs/', ''))).song.tags.themes).toEqual([
      'adoration',
      'holy_spirit',
    ]);
  });
});

describe('Resenha/Fraternidade category of a new song', () => {
  const box = (name: string) =>
    within(screen.getByRole('group', { name: 'Categorias' })).getByRole('checkbox', { name });

  it('replaces the other categories, hides moments and seasons, and is what is sent (BR29)', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ChordEditorScreen />);
    await write('[D]Letra fictícia');
    await fillRequired(user);
    await user.click(box('Missa'));
    await user.click(screen.getByRole('checkbox', { name: 'Entrada' }));
    await user.click(box('Adoração'));

    await user.click(box('Resenha/Fraternidade'));

    expect((box('Missa') as HTMLInputElement).checked).toBe(false);
    expect((box('Adoração') as HTMLInputElement).checked).toBe(false);
    expect(screen.queryByRole('group', { name: 'Momentos indicados' })).toBeNull();
    await user.click(submit());
    await screen.findByText(/Envio registrado/);
    const href = screen.getByRole('link', { name: 'Ver envio' }).getAttribute('href') ?? '';
    const sent = await mock.client.songs.get(href.replace('/songs/', ''));
    expect(sent.song.tags).toMatchObject({ moments: [], seasons: [], themes: ['fellowship'] });
  });

  it('offers the genres only in Resenha/Fraternidade, and sends the ones marked (BR83)', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ChordEditorScreen />);
    await write('[D]Letra fictícia');
    await fillRequired(user);
    await user.click(box('Missa'));
    expect(screen.queryByRole('group', { name: 'Gênero' })).toBeNull();

    await user.click(box('Resenha/Fraternidade'));
    const genres = within(screen.getByRole('group', { name: 'Gênero' }));
    await user.click(genres.getByRole('checkbox', { name: 'Sertanejo' }));
    await user.click(genres.getByRole('checkbox', { name: 'Rock' }));

    await user.click(submit());
    await screen.findByText(/Envio registrado/);
    const href = screen.getByRole('link', { name: 'Ver envio' }).getAttribute('href') ?? '';
    const sent = await mock.client.songs.get(href.replace('/songs/', ''));
    expect(sent.song.tags.genres).toEqual(['rock', 'sertanejo']);
  });

  it('is unmarked when another category is marked', async () => {
    const user = userEvent.setup();
    await renderApp(<ChordEditorScreen />);
    await user.click(box('Resenha/Fraternidade'));

    await user.click(box('Adoração'));

    expect((box('Resenha/Fraternidade') as HTMLInputElement).checked).toBe(false);
    expect((box('Adoração') as HTMLInputElement).checked).toBe(true);
  });
});

describe('moments and seasons of a new song', () => {
  const markMass = (user: ReturnType<typeof userEvent.setup>) =>
    user.click(
      within(screen.getByRole('group', { name: 'Categorias' })).getByRole('checkbox', {
        name: 'Missa',
      }),
    );

  it('only appear once the Mass category is marked', async () => {
    const user = userEvent.setup();
    await renderApp(<ChordEditorScreen />);
    expect(screen.queryByRole('group', { name: 'Momentos indicados' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Tempos litúrgicos indicados' })).toBeNull();

    await markMass(user);

    expect(screen.getByRole('group', { name: 'Momentos indicados' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Tempos litúrgicos indicados' })).toBeTruthy();
  });

  it('are dropped, not sent, when Mass is unmarked again', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ChordEditorScreen />);
    await write('[D]Letra fictícia');
    await fillRequired(user);
    await markMass(user);
    await user.click(screen.getByRole('checkbox', { name: 'Entrada' }));
    await user.click(screen.getByRole('checkbox', { name: 'Advento' }));
    await markMass(user);
    await user.click(
      within(screen.getByRole('group', { name: 'Categorias' })).getByRole('checkbox', {
        name: 'Adoração',
      }),
    );

    await user.click(submit());

    await screen.findByText(/Envio registrado/);
    const href = screen.getByRole('link', { name: 'Ver envio' }).getAttribute('href') ?? '';
    const sent = await mock.client.songs.get(href.replace('/songs/', ''));
    expect(sent.song.tags).toMatchObject({ moments: [], seasons: [], themes: ['adoration'] });
  });

  it('sends the marked seasons with the song', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ChordEditorScreen />);
    await write('[D]Letra fictícia');
    await fillRequired(user);
    await markMass(user);

    await user.click(screen.getByRole('checkbox', { name: 'Advento' }));
    await user.click(screen.getByRole('checkbox', { name: 'Quaresma' }));
    await user.click(screen.getByRole('checkbox', { name: 'Advento' }));
    await user.click(submit());

    await screen.findByText(/Envio registrado/);
    const href = screen.getByRole('link', { name: 'Ver envio' }).getAttribute('href') ?? '';
    const sent = await mock.client.songs.get(href.replace('/songs/', ''));
    expect(sent.song.tags.seasons).toEqual(['lent']);
  });

  it('says that marking none means any season', async () => {
    const user = userEvent.setup();
    await renderApp(<ChordEditorScreen />);
    await markMass(user);

    expect(screen.getByRole('group', { name: 'Tempos litúrgicos indicados' })).toHaveProperty(
      'textContent',
      expect.stringContaining('vale para qualquer tempo'),
    );
  });
});

describe('links of a new song', () => {
  const video = 'https://youtu.be/abcDEF12_-3';

  it('sends them with the song', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ChordEditorScreen />);
    await write('[D]Letra fictícia');
    await fillRequired(user);

    await user.click(screen.getByLabelText('Link do YouTube (opcional)'));
    await user.paste(video);
    await user.click(submit());

    await screen.findByText(/Envio registrado/);
    const href = screen.getByRole('link', { name: 'Ver envio' }).getAttribute('href') ?? '';
    const sent = await mock.client.songs.get(href.replace('/songs/', ''));
    expect(sent.song.links).toEqual({ youtube: video, spotify: null });
  });

  it('says what each field accepts', async () => {
    const user = userEvent.setup();
    await renderApp(<ChordEditorScreen />);
    await write('[D]Letra fictícia');
    await fillRequired(user);

    await user.click(screen.getByLabelText('Link do Spotify (opcional)'));
    await user.paste(video);
    await user.click(submit());

    expect(screen.getByText('Use um link https de faixa do Spotify.')).toBeTruthy();
    expect(screen.queryByText(/Envio registrado/)).toBeNull();
  });
});

describe('sending a version of another song (BR58)', () => {
  it('finds the principal by the title and sends the song as its simplified version', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ChordEditorScreen />);
    await user.type(screen.getByLabelText('Título'), 'Gratidão');
    await user.type(screen.getByLabelText('Artista ou autor'), 'Autor fictício');
    await user.click(screen.getByRole('checkbox', { name: /Declaro que tenho autorização/ }));
    await write('[G]Letra fictícia');

    await user.selectOptions(screen.getByLabelText('Esta música é'), 'Versão de outra música');
    await user.click(submit());
    expect(
      await screen.findByText('Escolha a música principal ou marque esta como principal.'),
    ).toBeTruthy();

    await user.click(
      await screen.findByRole('button', {
        name: 'Escolher Gratidão, de Coro Exemplo (fictício)',
      }),
    );
    expect(screen.getByText('Versão de Gratidão, de Coro Exemplo (fictício)')).toBeTruthy();
    await user.selectOptions(screen.getByLabelText('O que esta versão traz'), 'Simplificada');
    await user.click(submit());

    await screen.findByText(/Envio registrado/);
    const id = screen.getByRole('link', { name: 'Ver envio' }).getAttribute('href') ?? '';
    const sent = await mock.client.songs.get(id.replace('/songs/', ''));
    // A escolhida já era versão: a nova fica com a principal dela.
    expect(sent.song.versionOf).toMatchObject({
      kind: 'simplified',
      main: { id: 'song-gratitude' },
    });
  });

  it('sends the song as a principal one when nothing is said', async () => {
    const user = userEvent.setup();
    await renderApp(<ChordEditorScreen />);

    expect((screen.getByLabelText('Esta música é') as HTMLSelectElement).value).toBe('principal');
    await user.selectOptions(screen.getByLabelText('Esta música é'), 'Versão de outra música');
    const search = screen.getByLabelText('Buscar a música principal');
    await user.type(search, 'xyz{Enter}');

    expect(await screen.findByText('Nenhuma música encontrada com esse nome.')).toBeTruthy();
    // Enter busca, e não envia o formulário.
    expect(screen.queryByText('Informe o título.')).toBeNull();
  });
});
