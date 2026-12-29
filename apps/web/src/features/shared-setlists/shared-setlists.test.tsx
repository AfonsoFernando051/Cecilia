import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { EventFormScreen } from '../events/event-form-screen';
import { SetlistSection } from '../setlists/setlist-section';
import { SetlistShareSection } from './setlist-share-section';
import { SharedSetlistLanding } from './shared-setlist-landing';
import { SharedSetlistScreen } from './shared-setlist-screen';

const { events, users } = MOCK_IDS;
const UNKNOWN = 'Zzz123_-Zzz123_-Zzz123_-Zzz123_-';

afterEach(() => {
  window.location.hash = '';
});

/** Carla gera um link da missa jovem; quem recebe é Ana ou Bruno. */
async function shareYouthMass(mock: MockApiClient, recipient: string = users.bruno) {
  await mock.controls.signInAs(users.carla);
  const { code } = await mock.client.sharing.create(events.youthMass);
  await mock.controls.signInAs(recipient);
  return code;
}

describe('SetlistShareSection (BR40)', () => {
  it('shows a new link once, counts the links and stops all of them', async () => {
    const user = userEvent.setup();
    await renderApp(<SetlistShareSection eventId={events.youthMass} message="Veja" />, {
      userId: users.carla,
    });

    await user.click(await screen.findByRole('button', { name: 'Gerar link' }));

    const link = await screen.findByRole('textbox', { name: 'Link do repertório' });
    expect((link as HTMLInputElement).value).toMatch(
      /^http:\/\/localhost(:\d+)?\/shared-setlist#code=[A-Za-z0-9_-]{32}$/,
    );
    expect(screen.getByText(/Este link aparece só agora/)).toBeTruthy();
    expect(await screen.findByText(/^1 link ativo\. Compartilhado desde /)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Parar de compartilhar' }));
    const dialog = screen.getByRole('dialog', { name: 'Parar de compartilhar' });
    await user.click(within(dialog).getByRole('button', { name: 'Parar' }));

    expect(await screen.findByText('Nenhum link deste repertório abre mais.')).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Link do repertório' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Parar de compartilhar' })).toBeNull();
  });

  it('stays out of sight for whoever cannot publish', async () => {
    await renderApp(<SetlistShareSection eventId={events.youthMass} message="Veja" />, {
      userId: users.ana,
    });

    await waitFor(() => expect(screen.queryByText('Verificando o compartilhamento')).toBeNull());
    expect(screen.queryByRole('button', { name: 'Gerar link' })).toBeNull();
  });
});

describe('SharedSetlistScreen (BR40)', () => {
  it('shows the songs and who shared them, without the place', async () => {
    let code = '';
    await renderApp(<Lazy code={() => code} />, {
      setup: async (mock) => {
        code = await shareYouthMass(mock);
      },
    });

    expect(await screen.findByRole('heading', { name: 'Missa jovem', level: 1 })).toBeTruthy();
    expect(screen.getByText('Compartilhado por Coral Jovem Exemplo')).toBeTruthy();
    const songs = screen.getByRole('list', { name: 'Músicas do repertório' });
    expect(within(songs).getByText('Reunidos à Mesa')).toBeTruthy();
    expect(within(songs).getByText('Gratidão')).toBeTruthy();
    expect(screen.queryByText(/Capela do bairro/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Tocar no modo músico' })).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Criar evento com este repertório' }).getAttribute('href'),
    ).toBe(`/events/new?shared=${code}`);
  });

  it('saves the songs as a playlist of the account', async () => {
    const user = userEvent.setup();
    let code = '';
    await renderApp(<Lazy code={() => code} />, {
      setup: async (mock) => {
        code = await shareYouthMass(mock);
      },
    });

    await user.click(await screen.findByRole('button', { name: 'Salvar como playlist' }));

    expect(await screen.findByText('Playlist “Missa jovem” criada.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Abrir a playlist' }).getAttribute('href')).toMatch(
      /^\/playlists\//,
    );
  });

  it('explains a link that no longer opens', async () => {
    await renderApp(<SharedSetlistScreen code={UNKNOWN} onPlay={() => undefined} />, {
      userId: users.bruno,
    });

    expect(await screen.findByText('Este link não abre mais')).toBeTruthy();
  });
});

describe('copying a shared repertoire into an event (BR40)', () => {
  it('takes a pasted link into an empty repertoire of the same type', async () => {
    const user = userEvent.setup();
    let link = '';
    await renderApp(
      <SetlistSection eventId={events.nextSundayMass} eventType="mass" date="2026-12-13" />,
      {
        setup: async (mock) => {
          const code = await shareYouthMass(mock, users.ana);
          const target = await mock.client.setlists.get(events.nextSundayMass);
          await mock.client.setlists.saveDraft(
            events.nextSundayMass,
            { items: [] },
            target.draftVersion,
          );
          link = `https://cecilia.app.br/shared-setlist#code=${code}`;
        },
      },
    );

    await user.click(
      await screen.findByRole('button', { name: 'Usar um repertório compartilhado' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Usar um repertório compartilhado' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Link recebido' }), 'nada');
    await user.click(within(dialog).getByRole('button', { name: 'Copiar o repertório' }));
    expect(
      within(dialog).getByText('Este não parece um link de repertório da Cecília.'),
    ).toBeTruthy();

    await user.clear(within(dialog).getByRole('textbox', { name: 'Link recebido' }));
    await user.type(within(dialog).getByRole('textbox', { name: 'Link recebido' }), link);
    await user.click(within(dialog).getByRole('button', { name: 'Copiar o repertório' }));

    expect(await screen.findByText('Repertório copiado para o rascunho.')).toBeTruthy();
    expect(screen.getAllByText('Reunidos à Mesa').length).toBeGreaterThan(0);
  });

  it('copies the repertoire into the event created from the link', async () => {
    let code = '';
    let eventId = '';
    await renderApp(<LazySection eventId={() => eventId} code={() => code} />, {
      setup: async (mock) => {
        code = await shareYouthMass(mock, users.ana);
        const created = await mock.client.events.create({
          ministryId: MOCK_IDS.ministries.parish,
          type: 'mass',
          title: 'Missa jovem',
          startsAt: '2027-01-10T22:00:00.000Z',
          endDate: null,
          endTime: null,
          timezone: 'America/Sao_Paulo',
          location: 'Matriz (fictícia)',
        });
        eventId = created.id;
      },
    });

    expect(await screen.findByText('Repertório copiado para o rascunho.')).toBeTruthy();
    expect(screen.getAllByText('Gratidão').length).toBeGreaterThan(0);
  });

  it('starts the new event with the type and the title of the shared one', async () => {
    let code = '';
    await renderApp(<LazyForm code={() => code} />, {
      setup: async (mock) => {
        code = await shareYouthMass(mock, users.ana);
      },
    });

    expect(await screen.findByText('Repertório: Missa jovem')).toBeTruthy();
    expect((screen.getByRole('textbox', { name: /Título/ }) as HTMLInputElement).value).toBe(
      'Missa jovem',
    );
    expect(
      (screen.getByRole('combobox', { name: /Tipo de evento/ }) as HTMLSelectElement).value,
    ).toBe('mass');
  });
});

describe('playing a shared repertoire (BR40)', () => {
  it('opens musician mode in the page of the link and comes back to it', async () => {
    const user = userEvent.setup();
    await renderApp(<SharedSetlistLanding />, {
      setup: async (mock) => {
        window.location.hash = `#code=${await shareYouthMass(mock)}`;
      },
    });

    await user.click(await screen.findByRole('button', { name: 'Tocar no modo músico' }));

    expect(await screen.findByRole('heading', { name: 'Reunidos à Mesa', level: 1 })).toBeTruthy();
    expect(screen.getByText('Compartilhado')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Sair do modo músico' }));
    expect(await screen.findByRole('heading', { name: 'Missa jovem', level: 1 })).toBeTruthy();
  });

  it('reopens on the song the tuner came back to', async () => {
    await renderApp(<SharedSetlistLanding />, {
      setup: async (mock) => {
        window.location.hash = `#code=${await shareYouthMass(mock)}&item=2`;
      },
    });

    expect(await screen.findByRole('heading', { name: 'Gratidão', level: 1 })).toBeTruthy();
  });

  /** Abre o link sem ninguém conectado neste navegador. */
  const visit = (item = '') =>
    renderApp(<SharedSetlistLanding />, {
      userId: null,
      setup: async (mock) => {
        window.location.hash = `#code=${await shareYouthMass(mock)}${item}`;
        await mock.client.session.signOut();
      },
    });

  it('shows and plays the songs to someone without an account (DEM-120)', async () => {
    const user = userEvent.setup();
    await visit();

    expect(await screen.findByRole('heading', { name: 'Missa jovem', level: 1 })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Salvar como playlist' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Criar evento com este repertório' })).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Principal' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Tocar no modo músico' }));

    expect(await screen.findByRole('heading', { name: 'Reunidos à Mesa', level: 1 })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Sair do modo músico' }));
    expect(await screen.findByRole('heading', { name: 'Missa jovem', level: 1 })).toBeTruthy();
  });

  it('offers the account to use the songs, without losing the link', async () => {
    const user = userEvent.setup();
    await visit();
    const invitation = within(
      await screen.findByRole('region', { name: 'Quer usar este repertório?' }),
    );
    expect(invitation.getByRole('button', { name: 'Criar conta' })).toBeTruthy();

    await user.click(invitation.getByRole('button', { name: 'Já tenho conta' }));
    await user.click(await screen.findByRole('button', { name: /Bruno/ }));

    expect(await screen.findByRole('button', { name: 'Salvar como playlist' })).toBeTruthy();
    expect(window.location.hash).toMatch(/^#code=/);
  });
});

/** O código só existe depois da preparação, que roda antes da renderização. */
function Lazy({ code }: { code: () => string }) {
  return <SharedSetlistScreen code={code()} onPlay={() => undefined} />;
}
function LazySection({ eventId, code }: { eventId: () => string; code: () => string }) {
  return (
    <SetlistSection eventId={eventId()} eventType="mass" date="2027-01-10" sharedCode={code()} />
  );
}
function LazyForm({ code }: { code: () => string }) {
  return <EventFormScreen sharedCode={code()} />;
}
