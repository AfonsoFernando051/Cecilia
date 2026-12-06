import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { EventEditScreen } from './event-edit-screen';
import { EventFormScreen } from './event-form-screen';

const PARISH_HALL = 'Salão paroquial (fictício)';
const local = async () =>
  (await screen.findByRole('combobox', { name: 'Local' })) as HTMLInputElement;
const option = (name: string) => screen.findByRole('option', { name });

async function typing(text: string) {
  const user = userEvent.setup();
  const app = await renderApp(<EventFormScreen />);
  await user.type(await local(), text);
  return { user, ...app };
}

describe('LocationField', () => {
  it('suggests the places the ministry already used, ignoring accents', async () => {
    await typing('salao');

    expect(await option(PARISH_HALL)).toBeTruthy();
    expect(screen.getByText('1 local sugerido')).toBeTruthy();
    expect((await local()).getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('listbox', { name: 'Locais já usados' })).toBeTruthy();
    expect(screen.queryByRole('option', { name: 'Capela do bairro (fictícia)' })).toBeNull();
  });

  it('fills the field with the suggestion chosen by keyboard, without sending the form', async () => {
    const { user } = await typing('salao');
    await option(PARISH_HALL);

    await user.keyboard('{ArrowDown}{Enter}');

    expect((await local()).value).toBe(PARISH_HALL);
    expect(screen.queryByRole('listbox')).toBeNull();
    // O Enter escolheu o local: o formulário não foi enviado, então não há erros de campo.
    expect(screen.queryByText('Informe o título.')).toBeNull();
  });

  it('fills the field with the clicked suggestion', async () => {
    const { user } = await typing('matriz');

    await user.click(await option('Igreja matriz (fictícia)'));

    expect((await local()).value).toBe('Igreja matriz (fictícia)');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('closes the list with Escape and keeps what was typed', async () => {
    const { user } = await typing('salao');
    await option(PARISH_HALL);

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('listbox')).toBeNull();
    expect((await local()).value).toBe('salao');
  });

  it('accepts a place that does not exist yet and records it with the event', async () => {
    const { user, mock } = await typing('Capela Santa Luzia');

    await user.type(screen.getByLabelText('Título'), 'Missa');
    await user.type(screen.getByLabelText('Data'), '2026-12-20');
    await user.click(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(async () =>
      expect(
        await mock.client.events.suggestLocations(MOCK_IDS.ministries.parish, 'santa'),
      ).toMatchObject([{ name: 'Capela Santa Luzia' }]),
    );
  });

  it('explains how to tell apart places with the same name', async () => {
    await renderApp(<EventFormScreen />);

    const hint = await screen.findByText(/Salão paroquial — Santa Luzia/);
    expect((await local()).getAttribute('aria-describedby')).toContain(hint.id);
  });

  it('says when the suggestions are unavailable and still accepts the text', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<EventFormScreen />);
    const field = await local();

    mock.controls.set({ offline: true });
    await user.type(field, 'Matriz');

    expect(await screen.findByText(/Sugestões indisponíveis agora/)).toBeTruthy();
    expect(field.value).toBe('Matriz');
  });

  it('offers other places when editing the place of an event', async () => {
    const user = userEvent.setup();
    await renderApp(<EventEditScreen eventId={MOCK_IDS.events.sundayMass} />);
    const field = await local();
    expect(field.value).toBe('Igreja matriz (fictícia)');
    expect(screen.queryByRole('listbox')).toBeNull();

    await user.clear(field);
    await user.type(field, 'cap');
    await user.click(await option('Capela (fictícia)'));

    expect(field.value).toBe('Capela (fictícia)');
  });
});
