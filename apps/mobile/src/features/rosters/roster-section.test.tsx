import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { EventScreen } from '../events/event-screen';
import { HomeScreen } from '../home/home-screen';

const { events, users } = MOCK_IDS;
const open = (eventId: string, userId: string = users.ana) =>
  renderApp(<EventScreen eventId={eventId} />, { userId });
const roster = async () => within(await screen.findByTestId('roster'));
const rowOf = (userId: string) => within(screen.getByTestId(`roster-${userId}`));

describe('the roster on the event screen (BR59)', () => {
  it('shows who is on it, what each one does and who goes', async () => {
    await open(events.sundayMass);

    expect((await roster()).getByText('1 vai · 1 não vai · 1 sem resposta')).toBeTruthy();
    expect(rowOf(users.ana).getByText('Voz')).toBeTruthy();
    expect(rowOf(users.ana).getByText('Vai')).toBeTruthy();
    expect(rowOf(users.bruno).getByText('Sem resposta')).toBeTruthy();
    expect(rowOf(users.carla).getByText('Motivo: Estarei viajando.')).toBeTruthy();
  });

  it('lets a musician say they go, without what only the coordination does or reads', async () => {
    await open(events.sundayMass, users.bruno);
    const section = await roster();
    expect(section.queryByRole('button', { name: 'Escalar alguém' })).toBeNull();
    expect(section.queryByText(/Motivo:/)).toBeNull();

    await fireEvent.press(section.getByRole('button', { name: 'Vou' }));

    await waitFor(() => expect(rowOf(users.bruno).getByText('Vai')).toBeTruthy());
  });

  it('takes an optional reason from who cannot go', async () => {
    await open(events.sundayMass, users.bruno);
    const section = await roster();

    await fireEvent.press(section.getByRole('button', { name: 'Não posso' }));
    await fireEvent.changeText(section.getByLabelText('Motivo (opcional)'), 'Trabalho');
    await fireEvent.press(section.getByRole('button', { name: 'Avisar que não posso' }));

    await waitFor(() => expect(rowOf(users.bruno).getByText('Motivo: Trabalho')).toBeTruthy());
    expect(screen.queryByLabelText('Motivo (opcional)')).toBeNull();
  });

  it('puts someone on the roster, with functions of the list and a new one', async () => {
    await open(events.nextSundayMass);
    await fireEvent.press(await screen.findByRole('button', { name: 'Escalar alguém' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    expect(screen.getByText('Escolha a pessoa.')).toBeTruthy();
    expect(screen.getByText('Escolha ao menos uma função.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: /^Pessoa/ }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Bruno Lima' }));
    await fireEvent(screen.getByRole('switch', { name: 'Violão' }), 'valueChange', true);
    await fireEvent.changeText(screen.getByLabelText('Outras funções'), 'Sanfona');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(rowOf(users.bruno).getByText('Violão, Sanfona')).toBeTruthy());
    expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull();
  });

  it('changes the functions of someone and takes them off', async () => {
    await open(events.sundayMass);
    const choose = async (name: string) => {
      await fireEvent.press(
        await screen.findByRole('button', { name: 'Ações de Bruno Lima na escala' }),
      );
      await fireEvent.press(
        within(screen.getByTestId('action-sheet')).getByRole('button', { name }),
      );
    };

    await choose('Mudar funções');
    expect(screen.getByRole('header', { name: 'Funções de Bruno Lima' })).toBeTruthy();
    await fireEvent(screen.getByRole('switch', { name: 'Voz' }), 'valueChange', true);
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(rowOf(users.bruno).getByText('Voz, Violão')).toBeTruthy());

    await choose('Tirar da escala');
    await waitFor(() => expect(screen.queryByTestId(`roster-${users.bruno}`)).toBeNull());
  });

  it('is not shown to a musician when nobody is on it', async () => {
    await open(events.nextSundayMass, users.bruno);
    await screen.findByRole('header', { name: 'Repertório' });

    expect(screen.queryByTestId('roster')).toBeNull();
  });
});

describe('the roster on the home screen', () => {
  it('leads the musician to what still waits for an answer', async () => {
    await renderApp(<HomeScreen />, { userId: users.bruno });

    const waiting = within(await screen.findByTestId('roster-invitations'));
    expect(waiting.getByRole('header', { name: 'Responda à escala' })).toBeTruthy();
    await fireEvent.press(
      waiting.getByRole('button', {
        name: /Missa das 10h.*Violão · Ministério de Música Exemplo/,
      }),
    );

    expect(router.push).toHaveBeenCalledWith(`/events/${events.sundayMass}`);
  });

  it('says nothing to who has nothing to answer', async () => {
    await renderApp(<HomeScreen />);
    await screen.findByTestId('home-agenda');

    expect(screen.queryByTestId('roster-invitations')).toBeNull();
  });
});
