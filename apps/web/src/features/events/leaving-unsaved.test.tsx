import { MOCK_IDS } from '@missa/api-client/mock';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Link from 'next/link';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { EventScreen } from './event-screen';

const { events } = MOCK_IDS;
const QUESTION = 'Sair do evento sem salvar?';

/** A API de navegação do navegador, que o jsdom não tem. */
class FakeNavigation extends EventTarget {
  readonly traverseTo = vi.fn();
  /** O voltar do navegador; `true` quando a tela o segurou. */
  goBack(cancelable = true) {
    const event = Object.assign(new Event('navigate', { cancelable }), {
      navigationType: 'traverse',
      destination: { key: 'lista', url: `${window.location.origin}/events` },
    });
    act(() => void this.dispatchEvent(event));
    return event.defaultPrevented;
  }
}

async function openEvent() {
  await renderApp(
    <>
      <Link href="/calendar">Calendário</Link>
      <EventScreen eventId={events.sundayMass} />
    </>,
  );
  await screen.findByLabelText('Tom de Luz da Manhã');
}
const changeKey = () => userEvent.selectOptions(screen.getByLabelText('Tom de Luz da Manhã'), 'A');
const question = async () => within(await screen.findByRole('dialog', { name: QUESTION }));

describe('leaving an event with the setlist not saved (DEM-177)', () => {
  let navigation: FakeNavigation;
  beforeEach(() => {
    router.push.mockClear();
    navigation = new FakeNavigation();
    vi.stubGlobal('navigation', navigation);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('asks before following any link of the page, and leaves only when confirmed', async () => {
    const user = userEvent.setup();
    await openEvent();
    await changeKey();

    await user.click(screen.getByRole('link', { name: 'Calendário' }));
    await user.click((await question()).getByRole('button', { name: 'Voltar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.getByText(/Há alterações ainda não salvas\./)).toBeTruthy();

    await user.click(screen.getByRole('link', { name: 'Editar evento' }));
    await user.click((await question()).getByRole('button', { name: 'Sair sem salvar' }));
    expect(router.push).toHaveBeenCalledExactlyOnceWith(`/events/${events.sundayMass}/edit`);
  });

  it('asks before an action of the menu that opens another screen', async () => {
    const user = userEvent.setup();
    await openEvent();
    await changeKey();

    await user.click(screen.getByRole('button', { name: 'Mais ações do evento' }));
    await user.click(await screen.findByRole('button', { name: 'Duplicar evento' }));

    const dialog = await question();
    expect(router.push).not.toHaveBeenCalled();
    await user.click(dialog.getByRole('button', { name: 'Sair sem salvar' }));
    expect(router.push).toHaveBeenCalledExactlyOnceWith(`/events/new?from=${events.sundayMass}`);
  });

  it('holds the back button of the browser until confirmed', async () => {
    const user = userEvent.setup();
    await openEvent();
    expect(navigation.goBack()).toBe(false);
    await changeKey();

    expect(navigation.goBack()).toBe(true);
    await user.click((await question()).getByRole('button', { name: 'Sair sem salvar' }));

    expect(navigation.traverseTo).toHaveBeenCalledExactlyOnceWith('lista');
    // Confirmado, o voltar repetido passa.
    expect(navigation.goBack()).toBe(false);
  });

  it('lets the back button go when the browser does not allow to hold it', async () => {
    await openEvent();
    await changeKey();

    navigation.goBack(false);

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('warns before closing or reloading the page, only with something not saved', async () => {
    await openEvent();
    const unload = () => !fireEvent(window, new Event('beforeunload', { cancelable: true }));
    expect(unload()).toBe(false);

    await changeKey();

    expect(unload()).toBe(true);
  });

  it('does not ask for a new tab nor for a place on this page', async () => {
    await openEvent();
    await changeKey();
    const link = screen.getByRole('link', { name: 'Calendário' });

    fireEvent.click(link, { ctrlKey: true });
    link.setAttribute('href', '#conteudo');
    fireEvent.click(link);

    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
