import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import type { MomentTemplateType } from '@missa/domain';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { SetlistSection } from './setlist-section';

const { rehearsal } = MOCK_IDS.events;
const moments = () =>
  screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);

const template = (mock: MockApiClient, type: MomentTemplateType, names: readonly string[]) =>
  mock.client.momentTemplates.create({
    type,
    name: `De ${type}`,
    description: '',
    moments: names,
  });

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
  const user = userEvent.setup();
  const view = await renderApp(
    <SetlistSection eventId={rehearsal} eventType="rehearsal" date="2026-12-03" />,
    { setup: async (mock) => void (await prepare(mock)) },
  );
  await user.click(await screen.findByRole('button', { name: 'Começar com um template' }));
  return { ...view, user };
}

async function pick(user: ReturnType<typeof userEvent.setup>, action: string, song: string) {
  await user.click(screen.getByRole('button', { name: action }));
  const dialog = await screen.findByRole('dialog');
  await user.type(within(dialog).getByLabelText('Buscar no catálogo'), song);
  // A música pode vir também nas sugestões do momento.
  const [first] = await within(dialog).findAllByRole('button', { name: `Escolher ${song}` });
  await user.click(first as HTMLElement);
}

describe('SetlistSection of a rehearsal with moments (BR76)', () => {
  it('offers the templates of every type and divides the rehearsal like a mass', async () => {
    const { user, mock } = await openWith(async (api) => {
      await template(api, 'mass', ['entrance', 'final']);
      await template(api, 'wedding', ['Alianças']);
    });
    const dialog = await screen.findByRole('dialog', { name: 'Começar com um template' });
    expect(await within(dialog).findByText('Entrada · Final')).toBeTruthy();
    expect(within(dialog).getByText('Alianças')).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Usar template De mass' }));

    expect(moments()).toEqual(['Entrada', 'Final']);
    await user.selectOptions(screen.getByLabelText('Momento da missa'), 'Glória');
    await user.click(screen.getByRole('button', { name: 'Adicionar momento' }));
    expect(moments()).toEqual(['Entrada', 'Glória', 'Final']);
    await user.click(screen.getByRole('button', { name: 'Remover o momento Final' }));
    await pick(user, 'Adicionar música em Entrada', 'Luz da Manhã');
    await user.click(await screen.findByRole('button', { name: 'Publicar repertório' }));
    expect(await screen.findByText('Sem música, não será publicado: Glória.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Publicar (simulado)' }));

    await waitFor(async () =>
      expect((await mock.client.setlists.get(rehearsal)).published?.momentsType).toBe('mass'),
    );
  });

  it('works with free names, keeps a song without a moment and goes back to a list', async () => {
    const { user, mock } = await openWith((api) => template(api, 'wedding', ['Alianças']));
    await user.click(await screen.findByRole('button', { name: 'Usar template De wedding' }));
    await pick(user, 'Adicionar música em Alianças', 'Presença');
    await pick(user, 'Adicionar música', 'Luz da Manhã');
    await waitFor(() => expect(moments()).toEqual(['Alianças', 'Sem momento']));

    await user.click(screen.getByRole('button', { name: 'Tirar a divisão em momentos' }));
    const dialog = await screen.findByRole('dialog', { name: 'Tirar a divisão em momentos' });
    await user.click(within(dialog).getByRole('button', { name: 'Tirar a divisão em momentos' }));
    await waitFor(() => expect(moments()).toEqual(['Presença', 'Luz da Manhã']));
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await screen.findByText('Rascunho salvo.');
    const { draft } = await mock.client.setlists.get(rehearsal);
    expect(draft.momentsType).toBeUndefined();
    expect(draft.items.map(({ momentName }) => momentName)).toEqual([null, null]);
  });

  it('keeps its moments of the mass as a template', async () => {
    const { user, mock } = await openWith((api) => template(api, 'mass', ['final']));
    await user.click(await screen.findByRole('button', { name: 'Usar template De mass' }));

    await user.click(screen.getByRole('button', { name: 'Salvar momentos como template' }));
    await user.type(await screen.findByLabelText('Nome do template'), 'Outro');
    await user.click(screen.getByRole('button', { name: 'Criar template' }));

    await screen.findByText(/^Template salvo\./);
    expect((await mock.client.momentTemplates.list())[0]).toMatchObject({
      type: 'mass',
      name: 'Outro',
      moments: ['final'],
    });
  });

  it('starts from a template of everyone, filtered by type (BR78)', async () => {
    const { user } = await openWith((api) => shareWithEveryone(api, ['mass', 'wedding']));
    const dialog = await screen.findByRole('dialog', { name: 'Começar com um template' });
    expect(await within(dialog).findByText('Você ainda não tem templates.')).toBeTruthy();

    await user.click(within(dialog).getByRole('button', { name: 'De todos' }));
    const list = await within(dialog).findByRole('list', { name: 'Templates de todos' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    await user.click(within(dialog).getByRole('button', { name: 'Missa' }));
    expect(within(dialog).queryByText('Alianças')).toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'Usar template De mass' }));

    expect(moments()).toEqual(['Entrada', 'Final']);
  });
});
