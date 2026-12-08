import { MOCK_IDS } from '@missa/api-client/mock';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { SPOTIFY, YOUTUBE } from '../../test/rehearsal-setlist';
import { SetlistSection } from './setlist-section';

const { events, users } = MOCK_IDS;
const ADD = 'Adicionar link de referência de Luz da Manhã';
const FIELD = 'Link de referência de Luz da Manhã';

async function editor(userId: string = users.ana) {
  const user = userEvent.setup();
  const view = await renderApp(
    <SetlistSection eventId={events.sundayMass} eventType="mass" date="2026-12-06" />,
    { userId },
  );
  // Os detalhes das 8 músicas passam do prazo padrão quando o monorepo roda tudo em paralelo.
  await screen.findByText('Luz da Manhã', undefined, { timeout: 12_000 });
  const link = async (url: string) => {
    await user.clear(screen.getByLabelText(FIELD));
    await user.paste(url);
    await user.click(screen.getByRole('button', { name: 'Usar link' }));
  };
  const save = async () => {
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await screen.findByText('Rascunho salvo.');
    return (await view.mock.client.setlists.get(events.sundayMass)).draft.items[0]?.referenceUrl;
  };
  return { ...view, user, link, save };
}

describe('reference link in the setlist editor', () => {
  it('adds, changes and removes the link of one item', async () => {
    const { user, link, save, mock } = await editor();

    await user.click(screen.getByRole('button', { name: ADD }));
    await link(YOUTUBE);
    expect(screen.getByText('Referência: YouTube')).toBeTruthy();
    expect(await save()).toBe(YOUTUBE);
    const published = (await mock.client.setlists.get(events.sundayMass)).published;
    expect(published?.items[0]?.referenceUrl).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Alterar link de Luz da Manhã' }));
    expect((screen.getByLabelText(FIELD) as HTMLInputElement).value).toBe(YOUTUBE);
    await link(SPOTIFY);
    expect(screen.getByText('Referência: Spotify')).toBeTruthy();
    expect(await save()).toBe(SPOTIFY);

    await user.click(screen.getByRole('button', { name: 'Remover link de Luz da Manhã' }));
    expect(screen.queryByText(/^Referência:/)).toBeNull();
    expect(await save()).toBeNull();
  });

  it('refuses a link from another service, saying what is accepted', async () => {
    const { user, link } = await editor();
    await user.click(screen.getByRole('button', { name: ADD }));

    await link('https://example.test/video');

    expect(
      screen.getByText('Use um link https de vídeo do YouTube ou de faixa do Spotify.'),
    ).toBeTruthy();
    expect(screen.queryByText(/^Referência:/)).toBeNull();
  });

  it('is not offered to who cannot edit the setlist', async () => {
    await editor(users.bruno);

    expect(screen.queryByRole('button', { name: ADD })).toBeNull();
  });
});
