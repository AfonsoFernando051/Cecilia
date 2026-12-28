/** Telas já ligadas à API: o que ainda não está ligado some, sem erro nem dado fictício. */
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { CalendarScreen } from '../features/calendar/calendar-screen';
import { ChordEditorScreen } from '../features/chord-editor/editor-screen';
import { EventFormScreen } from '../features/events/event-form-screen';
import { EventScreen } from '../features/events/event-screen';
import { HomeScreen } from '../features/home/home-screen';
import { MinistryScreen } from '../features/ministry/ministry-screen';
import { ModerationCaseScreen } from '../features/moderation/moderation-case-screen';
import { ModerationScreen } from '../features/moderation/moderation-screen';
import { MusicianScreen } from '../features/musician/musician-screen';
import { JoinMinistryScreen } from '../features/ministry/join-ministry-screen';
import { PlansScreen } from '../features/plans/plans-screen';
import { ProfileScreen } from '../features/profile/profile-screen';
import { SetlistSection } from '../features/setlists/setlist-section';
import { LibraryScreen } from '../features/songs/library-screen';
import { Screen } from '../ui/screen';
import { fakeApi, realDay } from './fake-api';
import { pickDate } from './pickers';
import { account, renderRealApp } from './render-real-app';
import { router } from './router-mock';

const button = (name: string | RegExp) => screen.queryByRole('button', { name });
const failure = () => screen.queryByText(/Ainda não disponível|Algo deu errado/);

describe('home in real mode', () => {
  it('shows the events without shortcuts to areas not connected', async () => {
    await renderRealApp(<HomeScreen />);

    const featured = await screen.findByTestId('home-featured');
    expect(within(featured).getByRole('header', { name: 'Missa da API' })).toBeTruthy();
    expect(button('Novo evento')).toBeTruthy();
    expect(await screen.findByRole('link', { name: 'Calendário litúrgico' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Downloads' })).toBeNull();
  });
});

describe('event in real mode', () => {
  it('shows what the API has and says what is not available yet', async () => {
    await renderRealApp(<EventScreen eventId="e1" />);

    expect(await screen.findByText('Missa da API')).toBeTruthy();
    expect(screen.getByText('Matriz da API')).toBeTruthy();
    expect(await screen.findByText('Repertório')).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Editar evento' })).toBeTruthy();
    expect(button('Abrir modo músico')).toBeNull();
    expect(failure()).toBeNull();
  });

  it('cancels the event through the API', async () => {
    const { session } = await renderRealApp(<EventScreen eventId="e1" />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Mais ações do evento' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar evento' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Confirmar cancelamento' }));

    await waitFor(() =>
      expect(session.send).toHaveBeenCalledWith('/events/e1/cancel', { method: 'POST' }),
    );
    expect(await screen.findByText('Cancelado')).toBeTruthy();
  });

  it('is created seeing the liturgical day of the date, computed and not reviewed', async () => {
    const { session } = await renderRealApp(<EventFormScreen />);

    await fireEvent.changeText(await screen.findByLabelText('Título'), 'Missa');
    await pickDate('Data', '2027-01-10');
    await fireEvent.changeText(screen.getByLabelText('Local'), 'Matriz');
    expect(await screen.findByText('Batismo do Senhor')).toBeTruthy();
    expect(screen.getByText(/Calculado e ainda não revisado/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/events/e1'));
    expect(session.send).toHaveBeenCalledWith(
      '/ministries/m1/events',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});

describe('ministry in real mode', () => {
  it('manages the real ministry without demonstration labels', async () => {
    await renderRealApp(<MinistryScreen />);

    expect(await screen.findByText('Convites')).toBeTruthy();
    expect(screen.queryByText(/Simulado/)).toBeNull();
  });

  it('does not suggest the invitation code of the demonstration', async () => {
    await renderRealApp(<JoinMinistryScreen />);

    expect(await screen.findByLabelText('Código do convite')).toBeTruthy();
    expect(screen.queryByText(/invitation-pending/)).toBeNull();
  });
});

describe('profile in real mode', () => {
  it('offers only what is connected, with no word about a prototype', async () => {
    await renderRealApp(<ProfileScreen />, { me: async () => ({ ...account, isModerator: true }) });

    expect(
      await screen.findByRole('link', { name: /^Coro real, Coordenação · \d+ membros?, Em uso$/ }),
    ).toBeTruthy();
    // As seções do Perfil são links; as áreas que a API não atende não aparecem.
    const link = (name: string) => screen.queryByRole('link', { name });
    expect(link('Calendário')).toBeTruthy();
    // O plano da conta vem do servidor (ADR-046).
    expect(link('Planos')).toBeTruthy();
    expect(link('Downloads')).toBeNull();
    expect(link('Moderação')).toBeTruthy();
    expect(screen.queryByText(/protótipo/i)).toBeNull();
    expect(screen.queryByText('Ferramentas da demonstração')).toBeNull();
    // As escolhas de leitura ficam no modo músico.
    expect(screen.queryByText('Mostrar acordes no modo músico')).toBeNull();
    expect(button('Excluir minha conta')).toBeTruthy();
  });

  it('asks the API to delete the account with the password typed', async () => {
    const { session } = await renderRealApp(<ProfileScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Excluir minha conta' }));
    await fireEvent.changeText(screen.getByLabelText('Sua senha'), 'senha-da-conta');
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar exclusão' }));

    await waitFor(() =>
      expect(session.requestAccountDeletion).toHaveBeenCalledWith('senha-da-conta'),
    );
    expect(shownText()).not.toMatch(demoWording);
  });

  it('sends no password for who enters only with Google', async () => {
    const { session } = await renderRealApp(<ProfileScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Excluir minha conta' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar exclusão' }));

    await waitFor(() => expect(session.requestAccountDeletion).toHaveBeenCalledWith(undefined));
  });
});

const demoWording = /simulad|fictíci|protótipo|servidor real|Mock/i;

/** Todo texto visível da árvore renderizada. */
function shownText(): string {
  return JSON.stringify(screen.toJSON()).replace(/"(?:[^"\\]|\\.)*":/g, ' ');
}

describe('library in real mode', () => {
  it('lists the catalog of the API without calling it fictitious', async () => {
    const { session } = await renderRealApp(<LibraryScreen />);

    // A API de mentira devolve a mesma música a toda busca: ela aparece em cada seleção.
    expect((await screen.findAllByLabelText(/^Caminho da API,/)).length).toBeGreaterThan(0);
    expect(screen.getByText('Cifras publicadas para qualquer pessoa cadastrada.')).toBeTruthy();
    expect(session.send).toHaveBeenCalledWith(expect.stringMatching(/^\/songs\?query=/), undefined);
    expect(shownText()).not.toMatch(demoWording);
  });

  it('sends a new sheet to moderation through the API, with no simulation label', async () => {
    const { session } = await renderRealApp(<ChordEditorScreen />);

    await fireEvent.changeText(await screen.findByLabelText('Título'), 'Caminho da API');
    await fireEvent.changeText(screen.getByLabelText('Artista ou autor'), 'Autor da API');
    await fireEvent.changeText(screen.getByLabelText('Cifra em ChordPro'), '[G]Luz');
    await fireEvent(
      screen.getByLabelText('Declaro que tenho autorização para compartilhar'),
      'valueChange',
      true,
    );
    expect(shownText()).not.toMatch(demoWording);
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar para moderação' }));

    expect(await screen.findByText(/aguarda moderação/)).toBeTruthy();
    expect(session.send).toHaveBeenCalledWith(
      '/songs/submissions',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});

describe('setlist in real mode', () => {
  it('prepares, saves and publishes through the API, with no simulation label', async () => {
    const { session } = await renderRealApp(
      <Screen title="Evento">
        <SetlistSection eventId="e1" eventType="mass" date="2027-01-10" />
      </Screen>,
    );

    await fireEvent.press(
      await screen.findByRole('button', { name: 'Adicionar música em Entrada' }),
    );
    expect(await screen.findByText(/Indicada para o momento/)).toBeTruthy();
    await fireEvent.press(await screen.findByLabelText('Escolher Caminho da API'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Salvar rascunho' }));

    expect(await screen.findByText('Rascunho salvo.')).toBeTruthy();
    expect(session.send).toHaveBeenCalledWith(
      '/events/e1/setlist/draft',
      expect.objectContaining({ method: 'PUT', headers: { 'if-match': '"1"' } }),
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Publicar repertório' }));
    expect(shownText()).not.toMatch(demoWording);
    await fireEvent.press(await screen.findByRole('button', { name: 'Publicar' }));

    expect(await screen.findByText('Repertório publicado.')).toBeTruthy();
    expect(session.send).toHaveBeenCalledWith(
      '/events/e1/setlist/publish',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(shownText()).not.toMatch(demoWording);
  });

  it('offers no Gloria when the day has none (BR08)', async () => {
    await renderRealApp(<SetlistSection eventId="e1" eventType="mass" date="2027-01-10" />, {
      send: fakeApi({
        'GET /liturgy/days/2027-01-10': { status: 200, body: { ...realDay, gloria: false } },
      }),
    });

    expect(await screen.findByRole('button', { name: 'Adicionar música em Entrada' })).toBeTruthy();
    await waitFor(() => expect(button('Adicionar música em Glória')).toBeNull());
    expect(failure()).toBeNull();
  });
});

describe('musician mode in real mode', () => {
  it('reads the published revision from the server, with no simulation or download wording', async () => {
    await renderRealApp(<MusicianScreen eventId="e1" />);

    expect(await screen.findByText('Caminho da API')).toBeTruthy();
    expect(screen.getByText(/Revisão 1/)).toBeTruthy();
    // Ler do servidor é o normal: o selo só aparece para a cópia baixada.
    expect(screen.queryByText(/Lendo do servidor/)).toBeNull();
    expect(shownText()).not.toMatch(demoWording);
  });

  it('does not tell to download when the server cannot be reached', async () => {
    await renderRealApp(<MusicianScreen eventId="e1" />, {
      send: fakeApi({ 'GET /events/e1/offline-manifest': { status: 503, body: undefined } }),
    });

    expect(await screen.findByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
    expect(screen.queryByText(/Baixe o repertório/)).toBeNull();
  });
});

describe('moderation in real mode', () => {
  const moderator = { me: async () => ({ ...account, isModerator: true }) };
  const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

  it('lists what waits for analysis, from the API, with no simulation label', async () => {
    await renderRealApp(<ModerationScreen />, moderator);

    expect(await screen.findByLabelText(/Cifra enviada/)).toBeTruthy();
    expect(screen.getByText(/enviada por Autora da API/)).toBeTruthy();
    expect(shownText()).not.toMatch(demoWording);
  });

  it('does not even ask the API for the queue of who is not a moderator', async () => {
    const { session } = await renderRealApp(<ModerationScreen />);

    expect(await screen.findByText('Área restrita a moderadores')).toBeTruthy();
    expect(session.send).not.toHaveBeenCalledWith('/moderation/queue', undefined);
  });

  it('approves through the API', async () => {
    const { session } = await renderRealApp(<ModerationCaseScreen songId="s2" />, moderator);
    await screen.findByRole('button', { name: 'Aprovar e publicar' });

    await press('Aprovar e publicar');

    expect(await screen.findByText('Cifra aprovada e publicada.')).toBeTruthy();
    expect(session.send).toHaveBeenCalledWith('/moderation/submissions/v2/decision', {
      method: 'POST',
      body: { kind: 'approve' },
    });
  });

  it('rejects with a reason through the API', async () => {
    const { session } = await renderRealApp(<ModerationCaseScreen songId="s2" />, moderator);
    await screen.findByRole('button', { name: 'Recusar' });

    await fireEvent.changeText(screen.getByLabelText('Motivo da recusa'), 'Falta autorização');
    await press('Recusar');

    expect(await screen.findByText('Cifra recusada.')).toBeTruthy();
    expect(session.send).toHaveBeenCalledWith('/moderation/submissions/v2/decision', {
      method: 'POST',
      body: { kind: 'reject', reason: 'Falta autorização' },
    });
  });
});

describe('calendar in real mode', () => {
  it('shows the computed days, saying what they are, with no demonstration wording', async () => {
    const base = fakeApi();
    const { session } = await renderRealApp(<CalendarScreen />, {
      send: jest.fn(async (path, request) => {
        const month = /^\/liturgy\/months\/(\d{4}-\d{2})$/.exec(path)?.[1];
        return month
          ? { status: 200, body: [{ ...realDay, date: `${month}-10` }] }
          : base(path, request);
      }),
    });

    expect(await screen.findByLabelText(/Batismo do Senhor/)).toBeTruthy();
    expect(screen.getByText(/Calculado e ainda não revisado/)).toBeTruthy();
    expect(shownText()).not.toMatch(demoWording);
    expect(session.send).toHaveBeenCalledWith(
      expect.stringMatching(/^\/liturgy\/months\//),
      undefined,
    );

    // O dia escolhido não repete o aviso, que já está no topo da tela.
    await fireEvent.press(screen.getByLabelText(/Batismo do Senhor/));
    expect(await screen.findByText('Batismo do Senhor')).toBeTruthy();
    expect(screen.getAllByText(/Calculado e ainda não revisado/)).toHaveLength(1);
  });
});

describe('plans in real mode (RF24, ADR-046)', () => {
  it('shows the plan the server gives the account, with no demonstration plan', async () => {
    const { session } = await renderRealApp(<PlansScreen />);

    expect(await screen.findByRole('header', { name: 'Gratuito' })).toBeTruthy();
    expect(screen.getByText('Seu plano')).toBeTruthy();
    expect(screen.getByText('• Exportação do repertório em PDF e PowerPoint')).toBeTruthy();
    expect(screen.getByText('• Rolagem automática no modo músico')).toBeTruthy();
    expect(session.send).toHaveBeenCalledWith('/me/entitlements', undefined);
    expect(screen.queryByText(/Premium/)).toBeNull();
    expect(shownText()).not.toMatch(demoWording);
  });

  it('says the plan is out of reach when the server fails, keeping everything released', async () => {
    await renderRealApp(<PlansScreen />, {
      send: fakeApi({ 'GET /me/entitlements': { status: 503, body: undefined } }),
    });

    expect(await screen.findByText('Algo deu errado')).toBeTruthy();
    expect(screen.getByText('Enquanto o plano não aparece, tudo continua liberado.')).toBeTruthy();
    expect(screen.queryByText('Ainda não disponível')).toBeNull();
  });
});
