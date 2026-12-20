import type { MinistryEvent } from '@missa/domain';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { VocalSuggestion } from './vocal-suggestion';

const MASS = {
  id: 'mass',
  title: 'Missa vespertina',
  startsAt: '2026-12-19T22:30:00.000Z',
  status: 'scheduled',
} as MinistryEvent;

/** Renderiza e espera o aparelho dizer o que guardou, dentro do `act`. */
async function showAt(iso: string) {
  const view = await renderApp(<VocalSuggestion events={[MASS]} />, {
    clock: () => new Date(iso),
  });
  await act(async () => undefined);
  return view;
}

const card = () => screen.queryByTestId('vocal-suggestion');

describe('VocalSuggestion', () => {
  it('invites to warm up the voice within the hour before the event', async () => {
    await showAt('2026-12-19T21:42:00.000Z');

    expect(await screen.findByText('Começa em 48 min')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Aqueça a voz para Missa vespertina' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Começar aquecimento' }));
    expect(router.push).toHaveBeenCalledWith('/vocal/before-event?event=mass');
  });

  it('stays hidden more than one hour before the event and after it starts', async () => {
    const { unmount } = await showAt('2026-12-19T21:00:00.000Z');
    expect(card()).toBeNull();
    await unmount();

    await showAt('2026-12-19T22:31:00.000Z');
    expect(card()).toBeNull();
  });

  it('leaves this event alone after "Agora não", and remembers it on the device', async () => {
    const { unmount } = await showAt('2026-12-19T22:00:00.000Z');
    const dismiss = await screen.findByRole('button', { name: 'Agora não' });

    await fireEvent.press(dismiss);
    expect(card()).toBeNull();
    await unmount();

    await showAt('2026-12-19T22:10:00.000Z');
    expect(card()).toBeNull();
  });
});
