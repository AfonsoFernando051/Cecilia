import { MOCK_IDS } from '@missa/api-client/mock';
import { shareBrands } from '@missa/app-core';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { setlistWithLinks } from '../../test/linked-songs';
import { renderApp } from '../../test/render-app';
import { SetlistSection } from './setlist-section';

const { events } = MOCK_IDS;

async function editor() {
  const user = userEvent.setup();
  await renderApp(
    <SetlistSection eventId={events.sundayMass} eventType="mass" date="2026-12-06" />,
    { setup: (mock) => setlistWithLinks(mock, 'mass') },
  );
  // Os detalhes das 8 músicas passam do prazo padrão quando o monorepo roda tudo em paralelo.
  await screen.findByText('Luz da Manhã', undefined, { timeout: 12_000 });
  return user;
}

describe('listening while preparing a setlist', () => {
  it('offers the recording of each song that has one', async () => {
    const user = await editor();

    await user.click(screen.getByRole('button', { name: 'Ouvir Luz da Manhã' }));
    expect(screen.getByRole('button', { name: 'Abrir no YouTube' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Ouvir Aclamação de Exemplo' }));
    expect(screen.getByRole('button', { name: 'Abrir no Spotify' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Ouvir Perdão/ })).toBeNull();
  });

  it('shows the icon of the service in the menu', async () => {
    const user = await editor();

    await user.click(screen.getByRole('button', { name: 'Ouvir Luz da Manhã' }));

    const icon = screen.getByRole('button', { name: 'Abrir no YouTube' }).querySelector('svg');
    expect(icon?.querySelector('path')?.getAttribute('d')).toBe(shareBrands.youtube.path);
  });

  it('offers it as soon as the song is added', async () => {
    const user = await editor();
    await user.click(screen.getByRole('button', { name: 'Mais ações de Luz da Manhã' }));
    await user.click(screen.getByRole('button', { name: 'Remover Luz da Manhã' }));
    expect(screen.queryByRole('button', { name: 'Ouvir Luz da Manhã' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Adicionar música' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Buscar no catálogo'), 'Luz da Manhã');
    await user.click(await within(dialog).findByRole('button', { name: 'Escolher Luz da Manhã' }));

    expect(await screen.findByRole('button', { name: 'Ouvir Luz da Manhã' })).toBeTruthy();
  });
});
