/** Telas já ligadas à API: o que ainda não está ligado some, sem erro nem dado fictício. */
import { sha256Hex } from '@missa/sync';
import { IDBFactory } from 'fake-indexeddb';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DashboardScreen } from '../features/dashboard/dashboard-screen';
import { DownloadsScreen } from '../features/downloads/downloads-screen';
import { createIndexedDbOfflineStore } from '../features/downloads/indexeddb-offline-store';
import { EventFormScreen } from '../features/events/event-form-screen';
import { EventScreen } from '../features/events/event-screen';
import { LibraryScreen } from '../features/catalog/library-screen';
import { SongScreen } from '../features/catalog/song-screen';
import { ChordEditorScreen } from '../features/chord-editor/editor-screen';
import { MinistryScreen } from '../features/ministries/ministry-screen';
import { ModerationCaseScreen } from '../features/moderation/moderation-case-screen';
import { ModerationScreen } from '../features/moderation/moderation-screen';
import { MusicianScreen } from '../features/musician-mode/musician-screen';
import { SetlistSection } from '../features/setlists/setlist-section';
import { PlansScreen } from '../features/plans/plans-screen';
import { ProfileScreen } from '../features/profile/profile-screen';
import { CalendarScreen } from '../features/calendar/calendar-screen';
import { fakeApi, offlinePackage, publishedSetlist, realDay, realVersion } from './fake-api';
import { router, setLocation } from './next-navigation';
import { account, renderRealApp } from './render-real-app';

const link = (name: string | RegExp) => screen.queryByRole('link', { name });
const failure = () => screen.queryByText(/Ainda não disponível|Algo deu errado/);

describe('dashboard in real mode', () => {
  it('shows the events without shortcuts to areas not connected', async () => {
    renderRealApp(<DashboardScreen />);

    expect(await screen.findByRole('link', { name: /Missa da API/ })).toBeTruthy();
    expect(link('Novo evento')).toBeTruthy();
    expect(link('Contribuir com cifra')).toBeTruthy();
    expect(link('Buscar músicas')).toBeTruthy();
    expect(link('Downloads')).toBeTruthy();
    expect(link('Calendário litúrgico')).toBeTruthy();
  });
});

describe('dashboard without events in real mode', () => {
  it('invites to prepare the setlist, which the API now serves', async () => {
    renderRealApp(<DashboardScreen />, {
      send: fakeApi({ 'GET /ministries/m1/events': { status: 200, body: [] } }),
    });

    expect(await screen.findByText('Nenhum evento agendado')).toBeTruthy();
    expect(screen.getByText(/para preparar o repertório/)).toBeTruthy();
  });
});

describe('event in real mode', () => {
  it('shows what the API has and says what is not available yet', async () => {
    renderRealApp(<EventScreen eventId="e1" />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Missa da API' })).toBeTruthy();
    expect(screen.getByText('Matriz da API')).toBeTruthy();
    expect(await screen.findByRole('heading', { level: 2, name: 'Repertório' })).toBeTruthy();
    expect(await screen.findByRole('link', { name: 'Editar evento' })).toBeTruthy();
    expect(link('Abrir modo músico')).toBeNull();
    expect(screen.queryByRole('button', { name: /Baixar/ })).toBeNull();
    expect(failure()).toBeNull();
  });

  it('cancels the event through the API', async () => {
    const user = userEvent.setup();
    const { session } = renderRealApp(<EventScreen eventId="e1" />);

    await user.click(await screen.findByRole('button', { name: 'Mais ações do evento' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar evento' }));
    expect(screen.queryByText(/protótipo/i)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Confirmar cancelamento' }));

    await waitFor(() =>
      expect(session.send).toHaveBeenCalledWith('/events/e1/cancel', { method: 'POST' }),
    );
    expect(await screen.findByText('Cancelado')).toBeTruthy();
  });

  it('is created seeing the liturgical day of the date, computed and not reviewed', async () => {
    const user = userEvent.setup();
    const { session } = renderRealApp(<EventFormScreen />);

    await user.type(await screen.findByLabelText('Título'), 'Missa');
    await user.type(screen.getByLabelText('Data'), '2027-01-10');
    await user.type(screen.getByRole('combobox', { name: 'Local' }), 'Matriz');
    expect(await screen.findByText('Batismo do Senhor')).toBeTruthy();
    expect(screen.getByText(/Calculado e ainda não revisado/)).toBeTruthy();
    expect(shownText()).not.toMatch(demoWording);
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/events/e1'));
    expect(session.send).toHaveBeenCalledWith(
      '/ministries/m1/events',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});

describe('ministry in real mode', () => {
  it('manages the real ministry without demonstration labels', async () => {
    renderRealApp(<MinistryScreen ministryId="m1" />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Coro real' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Convites/ })).toBeTruthy();
    expect(screen.queryByText(/Simulado|Mock/)).toBeNull();
  });
});

describe('profile in real mode', () => {
  it('offers only what is connected, with no word about a prototype', async () => {
    renderRealApp(<ProfileScreen />, { me: async () => ({ ...account, isModerator: true }) });

    const ministries = await screen.findByRole('list', { name: 'Meus ministérios' });
    expect(within(ministries).getByRole('link', { name: /Coro real/ }).textContent).toContain(
      'Coordenação',
    );
    expect(link('Downloads')).toBeTruthy();
    expect(link('Calendário')).toBeTruthy();
    // O plano vem do servidor (ADR-046).
    expect(link('Planos')).toBeTruthy();
    expect(link('Moderação')).toBeTruthy();
    expect(screen.queryByText(/protótipo/i)).toBeNull();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Excluir minha conta' }));
    expect(screen.getByRole('dialog', { name: 'Excluir minha conta' })).toBeTruthy();
    expect(screen.queryByText(/exclusão é simulada/)).toBeNull();
  });
});

describe('plans in real mode (RF24, ADR-046)', () => {
  it('shows the plan the server gives the account, with no demonstration plan', async () => {
    const { session } = renderRealApp(<PlansScreen />);

    const free = await screen.findByRole('region', { name: 'Gratuito' });
    expect(within(free).getByText('Seu plano')).toBeTruthy();
    expect(within(free).getByText('Exportação do repertório em PDF e PowerPoint')).toBeTruthy();
    expect(within(free).getByText('Rolagem automática no modo músico')).toBeTruthy();
    expect(session.send).toHaveBeenCalledWith('/me/entitlements', undefined);
    expect(screen.queryByText(/Premium/)).toBeNull();
    expect(shownText()).not.toMatch(demoWording);
  });

  it('says the plan is out of reach when the server fails, keeping everything released', async () => {
    renderRealApp(<PlansScreen />, {
      send: fakeApi({ 'GET /me/entitlements': { status: 503, body: undefined } }),
    });

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText('Enquanto o plano não aparece, tudo continua liberado.')).toBeTruthy();
    expect(screen.queryByText('Ainda não disponível')).toBeNull();
  });
});

const demoWording = /simulad|fictíci|protótipo|servidor real|Mock/i;

/** O texto que a pessoa lê: sem os scripts e estilos que o tema coloca na página. */
function shownText(root: HTMLElement = document.body): string {
  const copy = root.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('script, style').forEach((node) => node.remove());
  return copy.textContent ?? '';
}

describe('library in real mode', () => {
  it('lists the catalog of the API without calling it fictitious', async () => {
    const { session } = renderRealApp(<LibraryScreen />);

    const mass = await screen.findByRole('list', { name: 'Músicas de Missa' });
    expect(within(mass).getByRole('link', { name: /Caminho da API/ })).toBeTruthy();
    expect(screen.getByText('Cifras publicadas para qualquer pessoa cadastrada.')).toBeTruthy();
    expect(session.send).toHaveBeenCalledWith(expect.stringMatching(/^\/songs\?query=/), undefined);
    expect(shownText()).not.toMatch(demoWording);
  });

  it('shows the first artists among the results, and leads to all of them', async () => {
    const user = userEvent.setup();
    const artist = (n: number) => ({ id: `a${n}`, name: `Artista ${n}`, songCount: n });
    window.history.replaceState(null, '', '/songs?q=artista');
    setLocation('/songs', 'q=artista');
    renderRealApp(<LibraryScreen />, {
      send: fakeApi({
        'GET /artists': {
          status: 200,
          body: { items: [1, 2, 3].map(artist), page: 1, pageSize: 3, total: 7 },
        },
      }),
    });

    const artists = await screen.findByRole('list', { name: 'Artistas' });
    expect(within(artists).getAllByRole('listitem')).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'Ver os 7 artistas' }));

    expect(window.location.search).toBe('?q=artista&in=artists');
  });

  it('opens a song with its sheet', async () => {
    renderRealApp(<SongScreen songId="s1" />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Caminho da API' })).toBeTruthy();
    expect(screen.getByText('Autor da API')).toBeTruthy();
    expect(shownText()).not.toMatch(demoWording);
  });

  it('sends a new sheet to moderation through the API, with no simulation label', async () => {
    const user = userEvent.setup();
    const { session } = renderRealApp(<ChordEditorScreen />);

    await user.type(await screen.findByLabelText('Título'), 'Caminho da API');
    await user.type(screen.getByLabelText('Artista ou autor'), 'Autor da API');
    await user.type(screen.getByLabelText('Cifra em ChordPro'), '[G]Luz');
    expect(shownText()).not.toMatch(demoWording);
    await user.click(screen.getByRole('checkbox', { name: /Declaro que tenho autorização/ }));
    await user.click(screen.getByRole('button', { name: 'Enviar para moderação' }));

    await waitFor(() =>
      expect(session.send).toHaveBeenCalledWith(
        '/songs/submissions',
        expect.objectContaining({ method: 'POST' }),
      ),
    );
    expect(await screen.findByText(/aguarda moderação/)).toBeTruthy();
  });
});

describe('setlist in real mode', () => {
  it('prepares, saves and publishes through the API, with no simulation label', async () => {
    const user = userEvent.setup();
    const { session } = renderRealApp(
      <SetlistSection eventId="e1" eventType="mass" date="2027-01-10" />,
    );

    await user.click(await screen.findByRole('button', { name: 'Adicionar música em Entrada' }));
    const picker = await screen.findByRole('dialog', { name: 'Adicionar música: Entrada' });
    expect(
      await within(picker).findByText(/Música indicada para o momento|Indicada para o momento/),
    ).toBeTruthy();
    await user.click(
      await within(picker).findByRole('button', { name: 'Escolher Caminho da API' }),
    );
    await user.click(await screen.findByRole('button', { name: 'Salvar rascunho' }));

    expect(await screen.findByText('Rascunho salvo.')).toBeTruthy();
    expect(session.send).toHaveBeenCalledWith(
      '/events/e1/setlist/draft',
      expect.objectContaining({ method: 'PUT', headers: { 'if-match': '"1"' } }),
    );

    await user.click(screen.getByRole('button', { name: 'Publicar repertório' }));
    const dialog = await screen.findByRole('dialog', { name: 'Publicar repertório' });
    expect(shownText(dialog)).not.toMatch(demoWording);
    await user.click(within(dialog).getByRole('button', { name: 'Publicar' }));

    expect(await screen.findByText('Repertório publicado.')).toBeTruthy();
    expect(session.send).toHaveBeenCalledWith(
      '/events/e1/setlist/publish',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(shownText()).not.toMatch(demoWording);
  });

  it('offers no Gloria when the day has none (BR08)', async () => {
    renderRealApp(<SetlistSection eventId="e1" eventType="mass" date="2027-01-10" />, {
      send: fakeApi({
        'GET /liturgy/days/2027-01-10': { status: 200, body: { ...realDay, gloria: false } },
      }),
    });

    expect(await screen.findByRole('button', { name: 'Adicionar música em Entrada' })).toBeTruthy();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Adicionar música em Glória' })).toBeNull(),
    );
    expect(failure()).toBeNull();
  });
});

describe('musician mode in real mode', () => {
  it('reads the published revision from the server, with no simulation or download wording', async () => {
    renderRealApp(<MusicianScreen eventId="e1" />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Caminho da API' })).toBeTruthy();
    expect(screen.getByText(/Revisão 1/)).toBeTruthy();
    // Ler do servidor é o normal: o selo só aparece para a cópia baixada.
    expect(screen.queryByText(/Lendo do servidor/)).toBeNull();
    expect(shownText()).not.toMatch(demoWording);
  });

  it('still tells to download while the server cannot be reached', async () => {
    renderRealApp(<MusicianScreen eventId="e1" />, {
      send: fakeApi({ 'GET /events/e1/offline-manifest': { status: 503, body: undefined } }),
    });

    expect(await screen.findByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
    expect(screen.getByText(/Baixe o repertório/)).toBeTruthy();
  });
});

describe('moderation in real mode', () => {
  const moderator = { me: async () => ({ ...account, isModerator: true }) };

  it('lists what waits for analysis, from the API, with no simulation label', async () => {
    renderRealApp(<ModerationScreen />, moderator);

    expect(await screen.findByRole('link', { name: 'Cifra enviada' })).toBeTruthy();
    expect(screen.getByText(/enviada por Autora da API/)).toBeTruthy();
    expect(shownText()).not.toMatch(demoWording);
  });

  it('does not even ask the API for the queue of who is not a moderator', async () => {
    const { session } = renderRealApp(<ModerationScreen />);

    expect(await screen.findByText('Área restrita a moderadores')).toBeTruthy();
    expect(session.send).not.toHaveBeenCalledWith('/moderation/queue', undefined);
  });

  it('approves through the API', async () => {
    const user = userEvent.setup();
    const { session } = renderRealApp(<ModerationCaseScreen songId="s2" />, moderator);

    await user.click(await screen.findByRole('button', { name: 'Aprovar e publicar' }));

    expect(await screen.findByText('Cifra aprovada e publicada.')).toBeTruthy();
    expect(session.send).toHaveBeenCalledWith('/moderation/submissions/v2/decision', {
      method: 'POST',
      body: { kind: 'approve' },
    });
  });

  it('rejects with a reason through the API', async () => {
    const user = userEvent.setup();
    const { session } = renderRealApp(<ModerationCaseScreen songId="s2" />, moderator);

    await user.type(await screen.findByLabelText('Motivo da recusa'), 'Falta autorização');
    await user.click(screen.getByRole('button', { name: 'Recusar' }));

    expect(await screen.findByText('Cifra recusada.')).toBeTruthy();
    expect(session.send).toHaveBeenCalledWith('/moderation/submissions/v2/decision', {
      method: 'POST',
      body: { kind: 'reject', reason: 'Falta autorização' },
    });
  });
});

describe('downloads in real mode (DEM-021)', () => {
  const published = {
    send: fakeApi({ 'GET /events/e1/setlist': { status: 200, body: publishedSetlist } }),
  };
  const browser = () => {
    const factory = new IDBFactory();
    return (accountId: string) => createIndexedDbOfflineStore(accountId, factory);
  };

  it('keeps the copy on the device, checked against the SHA-256 of the server, with no simulation label', async () => {
    const user = userEvent.setup();
    const openOfflineStore = browser();
    renderRealApp(<DownloadsScreen />, published, { openOfflineStore });

    await user.click(await screen.findByRole('button', { name: 'Baixar repertório' }));

    expect(await screen.findByText(/Baixado · revisão 1/)).toBeTruthy();
    expect(screen.getByText(/Vale até/)).toBeTruthy();
    expect(shownText()).not.toMatch(demoWording);
    const kept = await openOfflineStore(account.id).read('e1');
    expect(kept?.payloads).toEqual({ v1: realVersion.chordPro });
    expect(kept?.manifest.items[0]?.hash).toBe(sha256Hex(realVersion.chordPro));
  });

  it('shows the copy again after the app is reopened', async () => {
    const user = userEvent.setup();
    const openOfflineStore = browser();
    const first = renderRealApp(<DownloadsScreen />, published, {
      openOfflineStore,
    });
    await user.click(await screen.findByRole('button', { name: 'Baixar repertório' }));
    await screen.findByText(/Baixado · revisão 1/);
    first.unmount();

    renderRealApp(<DownloadsScreen />, published, { openOfflineStore });

    expect(await screen.findByText(/Baixado · revisão 1/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Renovar validade' })).toBeTruthy();
  });

  describe('storage the browser may erase (ADR-021)', () => {
    const browserStorage = (grants: boolean) => {
      const storage = { persisted: vi.fn(async () => false), persist: vi.fn(async () => grants) };
      Object.defineProperty(navigator, 'storage', { value: storage, configurable: true });
      return storage;
    };
    afterEach(() => Reflect.deleteProperty(navigator, 'storage'));

    it('asks the browser to keep the copies once there is one, and says nothing when it agrees', async () => {
      const user = userEvent.setup();
      const storage = browserStorage(true);
      renderRealApp(<DownloadsScreen />, published, { openOfflineStore: browser() });
      expect(storage.persist).not.toHaveBeenCalled();

      await user.click(await screen.findByRole('button', { name: 'Baixar repertório' }));

      expect(await screen.findByText(/Baixado · revisão 1/)).toBeTruthy();
      await waitFor(() => expect(storage.persist).toHaveBeenCalledTimes(1));
      expect(screen.queryByText(/pode apagar/)).toBeNull();
    });

    it('warns that the browser may erase the copies when it refuses to keep them', async () => {
      const user = userEvent.setup();
      browserStorage(false);
      renderRealApp(<DownloadsScreen />, published, { openOfflineStore: browser() });

      await user.click(await screen.findByRole('button', { name: 'Baixar repertório' }));

      expect(
        await screen.findByText(/O navegador pode apagar estas cópias se faltar espaço/),
      ).toBeTruthy();
    });

    it('does not warn nor ask while there is no copy on the device', async () => {
      const storage = browserStorage(false);
      renderRealApp(<DownloadsScreen />, published, { openOfflineStore: browser() });

      expect(await screen.findByRole('button', { name: 'Baixar repertório' })).toBeTruthy();
      expect(storage.persist).not.toHaveBeenCalled();
      expect(screen.queryByText(/pode apagar/)).toBeNull();
    });
  });

  it('refuses a copy whose content does not match the hash of the server', async () => {
    const user = userEvent.setup();
    const openOfflineStore = browser();
    renderRealApp(
      <DownloadsScreen />,
      {
        send: fakeApi({
          'GET /events/e1/setlist': { status: 200, body: publishedSetlist },
          'GET /events/e1/offline-manifest': {
            status: 200,
            body: { ...offlinePackage, payloads: { v1: 'conteúdo adulterado' } },
          },
        }),
      },
      { openOfflineStore },
    );

    await user.click(await screen.findByRole('button', { name: 'Baixar repertório' }));

    expect(await screen.findByText(/chegou incompleto e foi descartado/)).toBeTruthy();
    expect(await openOfflineStore(account.id).list()).toEqual([]);
  });
});

describe('calendar in real mode', () => {
  it('shows the computed days, saying what they are, with no demonstration wording', async () => {
    const base = fakeApi();
    renderRealApp(<CalendarScreen />, {
      send: async (path, request) => {
        const month = /^\/liturgy\/months\/(\d{4}-\d{2})$/.exec(path)?.[1];
        return month
          ? { status: 200, body: [{ ...realDay, date: `${month}-10` }] }
          : base(path, request);
      },
    });

    expect(await screen.findByRole('button', { name: /Batismo do Senhor/ })).toBeTruthy();
    expect(screen.getByText(/Calculado e ainda não revisado/)).toBeTruthy();
    expect(shownText()).not.toMatch(demoWording);

    // O dia escolhido não repete o aviso, que já está no topo da página.
    fireEvent.click(screen.getByRole('button', { name: /Batismo do Senhor/ }));
    expect(await screen.findByText('Batismo do Senhor')).toBeTruthy();
    expect(screen.getAllByText(/Calculado e ainda não revisado/)).toHaveLength(1);
  });
});
