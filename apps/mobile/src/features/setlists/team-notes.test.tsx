import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen } from '@testing-library/react-native';
import { publishTeamNotes } from '../../test/publish-team-notes';
import { renderApp } from '../../test/render-app';
import { Screen } from '../../ui/screen';
import { SetlistSection } from './setlist-section';

const { events, users } = MOCK_IDS;
const section = (
  <Screen title="Evento">
    <SetlistSection eventId={events.sundayMass} eventType="mass" date="2026-12-06" />
  </Screen>
);
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

describe('team notes in the setlist of the event (BR71)', () => {
  it('writes a note for one function and saves it with the draft', async () => {
    const { mock } = await renderApp(section);
    await screen.findByText('Luz da Manhã');

    await press('Mais ações de Luz da Manhã');
    await press('Anotações de Luz da Manhã');
    await fireEvent.press(screen.getByLabelText(/^Para quem/));
    await fireEvent.press(screen.getByText('Baixo'));
    await fireEvent.changeText(screen.getByLabelText('Anotação'), 'entra só no refrão');
    await press('Guardar no rascunho');
    await press('Fechar');
    await press('Salvar rascunho');

    expect(await screen.findByText('Rascunho salvo.')).toBeTruthy();
    const { draft } = await mock.client.setlists.get(events.sundayMass);
    expect(draft.items[0]?.notes).toEqual([{ audience: 'bass', text: 'entra só no refrão' }]);
  });

  it('is only read by who does not edit the setlist', async () => {
    await renderApp(section, { userId: users.bruno, setup: publishTeamNotes });

    expect(await screen.findByText(/entra só no refrão/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Mais ações/ })).toBeNull();
  });
});
