import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { SetlistSection } from './setlist-section';

const { events, users, songs } = MOCK_IDS;
const renderSunday = (userId: string = users.ana) =>
  renderApp(<SetlistSection eventId={events.sundayMass} eventType="mass" date="2026-12-06" />, {
    userId,
  });

const list = () => screen.findByRole('list', { name: 'Repertório' });
const titles = (element: HTMLElement) =>
  within(element)
    .getAllByRole('heading', { level: 3 })
    .map((h) => h.textContent);

describe('SetlistSection for editors', () => {
  it('reuses the repertoire of another event in the same ministry', async () => {
    await renderApp(
      <SetlistSection
        eventId={events.nextSundayMass}
        eventType="mass"
        date="2026-12-13"
        reuseMinistryId={MOCK_IDS.ministries.parish}
      />,
      {
        setup: async ({ client }) => {
          const target = await client.setlists.get(events.nextSundayMass);
          await client.setlists.saveDraft(
            events.nextSundayMass,
            { items: [] },
            target.draftVersion,
          );
        },
      },
    );
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Reaproveitar repertório' }));
    const dialog = screen.getByRole('dialog', { name: 'Reaproveitar repertório' });
    const source = await within(dialog).findByRole('button', { name: /Missa das 10h/ });
    expect(within(dialog).queryByRole('button', { name: /Ensaio geral|Missa jovem/ })).toBeNull();
    await user.click(source);
    expect(await screen.findByText('Repertório copiado para o rascunho.')).toBeTruthy();
    await waitFor(async () => expect(titles(await list())[0]).toBe('Luz da Manhã'));
    expect(screen.getByRole('button', { name: 'Salvar rascunho' })).toHaveProperty(
      'disabled',
      false,
    );
  });

  it('shows the draft in order and flags unpublished changes', async () => {
    await renderSunday();

    const items = await list();
    await waitFor(() => expect(titles(items)[0]).toBe('Luz da Manhã'));
    expect(titles(items)).toHaveLength(8);
    expect(screen.getByText('Alterações não publicadas')).toBeTruthy();
    expect(screen.getByText('Publicado: revisão 1')).toBeTruthy();
  });

  it('saves a key change in the draft without changing the publication', async () => {
    const user = userEvent.setup();
    const { mock } = await renderSunday();
    await list();

    await user.selectOptions(await screen.findByLabelText('Tom de Luz da Manhã'), 'A');
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }));

    expect(await screen.findByText('Rascunho salvo.')).toBeTruthy();
    const state = await mock.client.setlists.get(events.sundayMass);
    expect(state.draft.items[0]?.eventKey).toBe('A');
    expect(state.published?.items[0]?.eventKey).toBe('G');
  });

  it('reorders, repeats and removes items', async () => {
    const user = userEvent.setup();
    await renderSunday();
    await screen.findByLabelText('Tom de Luz da Manhã');

    await user.click(screen.getByRole('button', { name: 'Descer Luz da Manhã' }));
    expect(titles(await list()).slice(0, 2)).toEqual(['Perdão, Senhor (exemplo)', 'Luz da Manhã']);

    await user.click(screen.getByRole('button', { name: 'Repetir Luz da Manhã' }));
    expect(titles(await list()).filter((t) => t === 'Luz da Manhã')).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Remover Perdão, Senhor (exemplo)' }));
    expect(titles(await list())).not.toContain('Perdão, Senhor (exemplo)');
  });

  it('disables moving beyond the edges', async () => {
    await renderSunday();
    await screen.findByLabelText('Tom de Luz da Manhã');

    expect(screen.getByRole('button', { name: 'Subir Luz da Manhã' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(screen.getByRole('button', { name: 'Descer Envio' })).toHaveProperty('disabled', true);
  });

  it('adds a suggested song to an empty moment, explaining the reason', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(
      <SetlistSection eventId={events.nextSundayMass} eventType="mass" date="2026-12-13" />,
    );
    await screen.findByLabelText('Tom de Caminho de Vigília');

    await user.click(screen.getByRole('button', { name: 'Adicionar em Ofertório' }));
    const dialog = await screen.findByRole('dialog', { name: 'Adicionar música: Ofertório' });
    expect(await within(dialog).findByText(/Indicada para o momento/)).toBeTruthy();
    await user.click(await within(dialog).findByRole('button', { name: 'Escolher Pão e Vinho' }));

    await waitFor(async () =>
      expect(titles(await list())).toEqual(['Caminho de Vigília', 'Pão e Vinho', 'Presença']),
    );
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await screen.findByText('Rascunho salvo.');
    const saved = (await mock.client.setlists.get(events.nextSundayMass)).draft.items[1];
    expect(saved).toMatchObject({ songId: 'song-bread-wine', eventKey: 'E', moment: 'offertory' });
  });

  it('lists catalog results beside suggestions only after the user types', async () => {
    const user = userEvent.setup();
    await renderApp(
      <SetlistSection eventId={events.rehearsal} eventType="mass" date="2026-12-06" />,
    );

    await user.click(await screen.findByRole('button', { name: 'Adicionar em Entrada' }));
    const dialog = await screen.findByRole('dialog');
    const vigil = { name: 'Escolher Caminho de Vigília' };
    await within(dialog).findByRole('button', vigil);
    expect(within(dialog).getAllByRole('button', vigil)).toHaveLength(1);

    await user.type(within(dialog).getByLabelText('Buscar no catálogo'), 'envio');
    expect(await within(dialog).findByRole('button', { name: 'Escolher Envio' })).toBeTruthy();
  });

  it('lets the coordinator search the catalog manually', async () => {
    const user = userEvent.setup();
    await renderSunday();
    await screen.findByLabelText('Tom de Luz da Manhã');

    await user.click(screen.getByRole('button', { name: 'Adicionar música' }));
    const dialog = await screen.findByRole('dialog', { name: 'Adicionar música' });
    await user.type(within(dialog).getByLabelText('Buscar no catálogo'), 'gratidao');

    await user.click(await within(dialog).findByRole('button', { name: 'Escolher Gratidão' }));

    await waitFor(async () => expect(titles(await list()).at(-1)).toBe('Gratidão'));
  });

  it('publishes a new immutable revision', async () => {
    const user = userEvent.setup();
    const { mock } = await renderSunday();
    await screen.findByLabelText('Tom de Luz da Manhã');

    await user.click(screen.getByRole('button', { name: 'Publicar repertório' }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Publicar repertório' })).getByRole(
        'button',
        {
          name: 'Publicar (simulado)',
        },
      ),
    );

    expect(await screen.findByText('Publicado: revisão 2')).toBeTruthy();
    expect(screen.queryByText('Alterações não publicadas')).toBeNull();
    const state = await mock.client.setlists.get(events.sundayMass);
    expect(state.published?.items.find((i) => i.itemKey === 'sm-7')?.eventKey).toBe('E');
  });

  it('reports a conflict when the draft changed elsewhere and reloads', async () => {
    const user = userEvent.setup();
    const { mock } = await renderSunday();
    await user.selectOptions(await screen.findByLabelText('Tom de Luz da Manhã'), 'A');
    await mock.client.setlists.saveDraft(events.sundayMass, { items: [] }, 1);

    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }));

    expect(await screen.findByText('Os dados mudaram')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Descartar e recarregar' }));
    expect(await screen.findByText('Nenhuma música no repertório')).toBeTruthy();
  });

  it('lets an editor without publish permission save but not publish', async () => {
    await renderSunday(users.carla);
    await screen.findByLabelText('Tom de Luz da Manhã');

    expect(screen.getByRole('button', { name: 'Salvar rascunho' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Publicar repertório' })).toBeNull();
    expect(screen.getByText(/não pode publicar/)).toBeTruthy();
  });

  it('flags withdrawn content', async () => {
    await renderApp(
      <SetlistSection eventId={events.rehearsal} eventType="rehearsal" date="2026-12-03" />,
      {
        setup: async ({ client, controls }) => {
          const { latest } = await client.songs.get(songs.morningLight);
          await client.setlists.saveDraft(
            events.rehearsal,
            {
              items: [
                {
                  itemKey: 'x',
                  songId: songs.morningLight,
                  songVersionId: latest.id,
                  moment: null,
                  momentName: null,
                  eventKey: latest.originalKey,
                },
              ],
            },
            1,
          );
          await controls.signInAs(users.carla);
          await client.moderation.takeDown(songs.morningLight, 'Retirada de teste');
          await controls.signInAs(users.ana);
        },
      },
    );

    expect(await screen.findByText('Conteúdo retirado')).toBeTruthy();
  });

  it('keeps a free list for rehearsals', async () => {
    await renderApp(
      <SetlistSection eventId={events.rehearsal} eventType="rehearsal" date="2026-12-03" />,
    );

    expect(await screen.findByText('Nenhuma música no repertório')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Adicionar em Entrada' })).toBeNull();
  });
});

describe('SetlistSection for musicians', () => {
  it('shows only the published revision without editing controls', async () => {
    await renderSunday(users.bruno);

    const items = await list();
    await waitFor(() => expect(titles(items)).toHaveLength(8));
    expect(screen.queryByRole('button', { name: 'Salvar rascunho' })).toBeNull();
    expect(screen.queryByLabelText('Tom de Luz da Manhã')).toBeNull();
    expect(screen.queryByText('Alterações não publicadas')).toBeNull();
  });

  it('explains that nothing was published yet', async () => {
    await renderApp(
      <SetlistSection eventId={events.nextSundayMass} eventType="mass" date="2026-12-13" />,
      {
        userId: users.bruno,
      },
    );

    expect(await screen.findByText('Repertório ainda não publicado')).toBeTruthy();
  });
});
