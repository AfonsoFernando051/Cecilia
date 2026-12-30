import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { publishTeamNotes } from '../../test/publish-team-notes';
import { SetlistSection } from './setlist-section';

const { events, users } = MOCK_IDS;

describe('team notes in the setlist of the event (BR70)', () => {
  it('writes a note for one function, changes it and removes it', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(
      <SetlistSection eventId={events.sundayMass} eventType="mass" date="2026-12-06" />,
    );
    const openNotes = async () => {
      await user.click(await screen.findByRole('button', { name: 'Mais ações de Luz da Manhã' }));
      await user.click(screen.getByRole('button', { name: 'Anotações de Luz da Manhã' }));
    };
    await openNotes();
    const dialog = within(screen.getByRole('dialog', { name: 'Anotações de Luz da Manhã' }));
    expect(dialog.getByRole('button', { name: 'Guardar no rascunho' })).toHaveProperty(
      'disabled',
      true,
    );

    await user.selectOptions(dialog.getByLabelText('Para quem'), 'Baixo');
    await user.type(dialog.getByLabelText('Anotação'), 'entra só no refrão{Enter}');
    await user.click(dialog.getByRole('button', { name: 'Mudar a anotação: Baixo' }));
    await user.type(dialog.getByLabelText('Anotação'), ' final{Enter}');
    await user.click(dialog.getByRole('button', { name: 'Fechar' }));

    expect(screen.getByText('entra só no refrão final')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await screen.findByText('Rascunho salvo.');
    const saved = async () =>
      (await mock.client.setlists.get(events.sundayMass)).draft.items[0]?.notes;
    expect(await saved()).toEqual([{ audience: 'bass', text: 'entra só no refrão final' }]);

    await openNotes();
    await user.click(screen.getByRole('button', { name: 'Tirar a anotação: Baixo' }));
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await waitFor(async () => expect((await saved()) ?? []).toEqual([]));
  });

  it('is only read by who does not edit the setlist', async () => {
    await renderApp(
      <SetlistSection eventId={events.sundayMass} eventType="mass" date="2026-12-06" />,
      { userId: users.bruno, setup: publishTeamNotes },
    );

    expect(await screen.findByText('entra só no refrão')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Mais ações/ })).toBeNull();
  });
});
