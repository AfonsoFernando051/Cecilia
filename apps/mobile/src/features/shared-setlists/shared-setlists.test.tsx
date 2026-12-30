import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import { fakeAndroidBack } from '../../test/android-back';
import { renderApp } from '../../test/render-app';
import { router } from '../../test/router-mock';
import { Screen } from '../../ui/screen';
import { EventFormScreen } from '../events/event-form-screen';
import { SetlistSection } from '../setlists/setlist-section';
import { SetlistShareSection } from './setlist-share-section';
import { SharedSetlistScreen } from './shared-setlist-screen';

const mockCopy = jest.fn();
jest.mock('../../providers/copy-text', () => ({ copyText: (text: string) => mockCopy(text) }));

const { events, users } = MOCK_IDS;
const UNKNOWN = 'Zzz123_-Zzz123_-Zzz123_-Zzz123_-';
const press = async (name: string | RegExp) =>
  fireEvent.press(await screen.findByRole('button', { name }));

/** Carla gera um link da missa jovem; quem recebe é Ana ou Bruno. */
async function shareYouthMass(mock: MockApiClient, recipient: string = users.bruno) {
  await mock.controls.signInAs(users.carla);
  const { code } = await mock.client.sharing.create(events.youthMass);
  await mock.controls.signInAs(recipient);
  return code;
}

const origin = process.env.EXPO_PUBLIC_INVITATION_ORIGIN;
beforeEach(() => {
  process.env.EXPO_PUBLIC_INVITATION_ORIGIN = 'https://cecilia.example/api/v1';
  mockCopy.mockReset().mockResolvedValue(true);
  router.push.mockClear();
  router.replace.mockClear();
});
afterEach(() => {
  process.env.EXPO_PUBLIC_INVITATION_ORIGIN = origin;
});

describe('SetlistShareSection (BR40)', () => {
  it('shows a new link once, copies it and stops all the links', async () => {
    await renderApp(
      <Screen title="Evento">
        <SetlistShareSection eventId={events.youthMass} message="Veja" />
      </Screen>,
      { userId: users.carla },
    );

    await fireEvent.press(await screen.findByRole('button', { name: 'Gerar link' }));

    const link = await screen.findByLabelText('Link do repertório');
    expect(link.props.children).toMatch(
      /^https:\/\/cecilia\.example\/shared-setlist#code=[A-Za-z0-9_-]{32}$/,
    );
    expect(await screen.findByText(/^1 link ativo\./)).toBeTruthy();
    await press('Copiar link do repertório');
    expect(await screen.findByText('Link copiado.')).toBeTruthy();
    expect(mockCopy).toHaveBeenCalledWith(link.props.children);
    await press('Copiar mensagem');
    expect(await screen.findByText('Mensagem copiada.')).toBeTruthy();
    expect(mockCopy).toHaveBeenLastCalledWith(`Veja\n${link.props.children}`);

    await press('Parar de compartilhar');
    await fireEvent.press(await screen.findByRole('button', { name: 'Parar' }));

    expect(await screen.findByText('Nenhum link deste repertório abre mais.')).toBeTruthy();
    expect(screen.queryByLabelText('Link do repertório')).toBeNull();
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
  async function openShared() {
    let code = '';
    await renderApp(<Lazy code={() => code} />, {
      setup: async (mock) => {
        code = await shareYouthMass(mock);
      },
    });
    await screen.findByText('Missa jovem');
    return code;
  }

  it('shows the songs and who shared them, without the place', async () => {
    await openShared();

    expect(screen.getByText('Compartilhado por Coral Jovem Exemplo')).toBeTruthy();
    expect(screen.getByText('Reunidos à Mesa')).toBeTruthy();
    expect(screen.getByText('Gratidão')).toBeTruthy();
    expect(screen.queryByText(/Capela do bairro/)).toBeNull();
  });

  it('comes back from the musician mode with the Android button (DEM-174)', async () => {
    const androidBack = fakeAndroidBack();
    await openShared();
    await press('Tocar no modo músico');
    await screen.findByText('Compartilhado');

    expect(await androidBack.press()).toBe(true);

    expect(await screen.findByText('Compartilhado por Coral Jovem Exemplo')).toBeTruthy();
    expect(await androidBack.press()).toBe(false);
    androidBack.restore();
  });

  it('plays it in musician mode and comes back', async () => {
    await openShared();

    await press('Tocar no modo músico');

    expect(await screen.findByText('Compartilhado')).toBeTruthy();
    expect(screen.getByText('Reunidos à Mesa')).toBeTruthy();
    await press('Sair do modo músico');
    expect(await screen.findByText('Compartilhado por Coral Jovem Exemplo')).toBeTruthy();
  });

  it('shows and plays it without an account, offering one to use the songs (DEM-120)', async () => {
    const visitor = { onSignIn: jest.fn(), onCreateAccount: jest.fn() };
    let code = '';
    await renderApp(<Lazy code={() => code} visitor={visitor} />, {
      userId: null,
      setup: async (mock) => {
        code = await shareYouthMass(mock);
        await mock.client.session.signOut();
      },
    });
    await screen.findByText('Missa jovem');

    expect(screen.queryByRole('button', { name: 'Salvar como playlist' })).toBeNull();
    await press('Tocar no modo músico');
    expect(await screen.findByText('Compartilhado')).toBeTruthy();
    // A rota do afinador pede sessão no app.
    expect(screen.queryByRole('button', { name: 'Abrir o afinador' })).toBeNull();
    await press('Sair do modo músico');

    await press('Criar conta');
    await press('Já tenho conta');
    expect(visitor.onCreateAccount).toHaveBeenCalledTimes(1);
    expect(visitor.onSignIn).toHaveBeenCalledTimes(1);
  });

  it('saves the songs as a playlist and starts an event with them', async () => {
    const code = await openShared();

    await press('Salvar como playlist');
    expect(await screen.findByText('Playlist “Missa jovem” criada.')).toBeTruthy();
    await press('Criar evento com este repertório');

    expect(router.push).toHaveBeenCalledWith(`/events/new?shared=${code}`);
  });

  it('explains a link that no longer opens', async () => {
    await renderApp(<SharedSetlistScreen code={UNKNOWN} />, { userId: users.bruno });

    expect(await screen.findByText('Este link não abre mais')).toBeTruthy();
  });
});

describe('copying a shared repertoire into an event (BR40)', () => {
  it('takes a pasted link into an empty repertoire of the same type', async () => {
    let link = '';
    await renderApp(
      <Screen title="Evento">
        <SetlistSection eventId={events.nextSundayMass} eventType="mass" date="2026-12-13" />
      </Screen>,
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

    await fireEvent.press(
      await screen.findByRole('button', { name: 'Usar um repertório compartilhado' }),
    );
    await fireEvent.changeText(await screen.findByLabelText('Link recebido'), 'nada');
    await press('Copiar o repertório');
    expect(screen.getByText('Este não parece um link de repertório da Cecília.')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Link recebido'), link);
    await press('Copiar o repertório');

    expect(await screen.findByText('Repertório copiado para o rascunho.')).toBeTruthy();
    expect(screen.getAllByText('Reunidos à Mesa').length).toBeGreaterThan(0);
  });

  it('starts the new event with the type and title of the shared one, then copies it', async () => {
    let code = '';
    await renderApp(<LazyForm code={() => code} />, {
      setup: async (mock) => {
        code = await shareYouthMass(mock, users.ana);
      },
    });

    expect(await screen.findByText('Repertório: Missa jovem')).toBeTruthy();
    expect(screen.getByLabelText('Título').props.value).toBe('Missa jovem');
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
  });
});

/** O código só existe depois da preparação, que roda antes da renderização. */
function Lazy({
  code,
  visitor = null,
}: {
  code: () => string;
  visitor?: ComponentProps<typeof SharedSetlistScreen>['visitor'];
}) {
  return <SharedSetlistScreen code={code()} visitor={visitor ?? null} />;
}
function LazyForm({ code }: { code: () => string }) {
  return <EventFormScreen sharedCode={code()} />;
}
function LazySection({ eventId, code }: { eventId: () => string; code: () => string }) {
  return (
    <Screen title="Evento">
      <SetlistSection eventId={eventId()} eventType="mass" date="2027-01-10" sharedCode={code()} />
    </Screen>
  );
}
