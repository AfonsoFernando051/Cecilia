import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import type { MomentTemplateType } from '@missa/domain';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { Screen } from '../../ui/screen';
import { SetlistSection } from './setlist-section';

const { rehearsal } = MOCK_IDS.events;
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));

const template = (mock: MockApiClient, type: MomentTemplateType, moments: readonly string[]) =>
  mock.client.momentTemplates.create({ type, name: `De ${type}`, description: '', moments });

/** Um de cada tipo pedido, de Bruno, aprovado por Carla. */
async function shareWithEveryone(mock: MockApiClient, types: readonly MomentTemplateType[]) {
  const { ana, bruno, carla } = MOCK_IDS.users;
  await mock.controls.signInAs(bruno);
  for (const type of types) {
    const moments = type === 'mass' ? ['entrance', 'final'] : ['Alianças'];
    await mock.client.momentTemplates.submit((await template(mock, type, moments)).id);
  }
  await mock.controls.signInAs(carla);
  for (const { template: sent } of (await mock.client.moderation.templates()).submissions) {
    await mock.client.moderation.reviewTemplate(sent.id, { kind: 'approve' });
  }
  await mock.controls.signInAs(ana);
}

async function openWith(prepare: (mock: MockApiClient) => Promise<unknown>) {
  const view = await renderApp(
    <Screen title="Evento">
      <SetlistSection eventId={rehearsal} eventType="rehearsal" date="2026-12-03" />
    </Screen>,
    { setup: async (mock) => void (await prepare(mock)) },
  );
  await press('Começar com um template');
  return view;
}

async function pick(action: string, song: string) {
  await press(action);
  await fireEvent.changeText(await screen.findByLabelText('Buscar no catálogo'), song);
  // A música pode vir também nas sugestões do momento.
  const [first] = await screen.findAllByLabelText(`Escolher ${song}`);
  await fireEvent.press(first as NonNullable<typeof first>);
  await waitFor(() => expect(screen.queryByLabelText('Buscar no catálogo')).toBeNull());
}

describe('SetlistSection of a rehearsal with moments (BR76)', () => {
  it('offers the templates of every type and divides the rehearsal like a mass', async () => {
    const { mock } = await openWith(async (api) => {
      await template(api, 'mass', ['entrance', 'final']);
      await template(api, 'wedding', ['Alianças']);
    });
    expect(await screen.findByText('Entrada · Final')).toBeTruthy();
    expect(screen.getByText('Alianças')).toBeTruthy();
    await press('Usar template De mass');

    await press('Adicionar momento');
    await fireEvent.press(await screen.findByRole('radio', { name: 'Glória' }));
    expect(screen.getByTestId('moment-gloria')).toBeTruthy();
    await press('Remover o momento Final');
    expect(screen.queryByTestId('moment-final')).toBeNull();
    await pick('Adicionar música em Entrada', 'Luz da Manhã');
    await press('Salvar rascunho');
    await screen.findByText('Rascunho salvo.');

    expect((await mock.client.setlists.get(rehearsal)).draft).toMatchObject({
      momentsType: 'mass',
      moments: ['entrance', 'gloria'],
    });
  });

  it('works with free names and goes back to a list, keeping the songs', async () => {
    const { mock } = await openWith((api) => template(api, 'wedding', ['Alianças']));
    await press('Usar template De wedding');
    await pick('Adicionar música em Alianças', 'Presença');

    await press('Tirar a divisão em momentos');
    const confirm = await screen.findAllByRole('button', { name: 'Tirar a divisão em momentos' });
    await fireEvent.press(confirm.at(-1) as NonNullable<(typeof confirm)[number]>);
    expect(screen.queryByTestId('moment-title')).toBeNull();
    await press('Salvar rascunho');
    await screen.findByText('Rascunho salvo.');

    const { draft } = await mock.client.setlists.get(rehearsal);
    expect(draft.momentsType).toBeUndefined();
    expect(draft.items.map(({ momentName }) => momentName)).toEqual([null]);
  });

  it('starts from a template of everyone, filtered by type (BR78)', async () => {
    await openWith((api) => shareWithEveryone(api, ['mass', 'wedding']));
    expect(await screen.findByText('Você ainda não tem templates.')).toBeTruthy();

    await press('De todos');
    expect(await screen.findByText('Alianças')).toBeTruthy();
    await press('Missa');
    expect(screen.queryByText('Alianças')).toBeNull();
    await press('Usar template De mass');

    expect(screen.getByTestId('moment-entrance')).toBeTruthy();
  });
});
