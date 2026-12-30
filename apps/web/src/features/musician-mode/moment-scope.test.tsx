/** Tocar só um momento do repertório (BR82). */
import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { MusicianScreen } from './musician-screen';

const { ministries, events } = MOCK_IDS;
const NAMES = ['Animação', 'Animação', 'Palestra', 'Envio'];

async function playRetreat(options: { momentOnly?: boolean; initialItemKey?: string } = {}) {
  let eventId = '';
  const setup = async (mock: MockApiClient) => {
    ({ id: eventId } = await mock.client.events.create({
      ministryId: ministries.parish,
      type: 'retreat',
      title: 'Retiro de exemplo',
      startsAt: '2027-01-08T22:00:00.000Z',
      endDate: '2027-01-10',
      endTime: null,
      timezone: 'America/Sao_Paulo',
      location: 'Casa de retiros (fictícia)',
    }));
    const sunday = await mock.client.setlists.get(events.sundayMass);
    const items = (sunday.published?.items ?? [])
      .slice(0, NAMES.length)
      .map((item, index) => ({ ...item, moment: null, momentName: NAMES[index] ?? null }));
    await mock.client.setlists.saveDraft(eventId, { items }, 1);
    await mock.client.setlists.publish(eventId, 'key-1');
  };
  function Retreat() {
    return <MusicianScreen eventId={eventId} {...options} />;
  }
  await renderApp(<Retreat />, { setup });
  await screen.findByRole('heading', { level: 1 });
  return userEvent.setup();
}

const picker = () => screen.getByRole('button', { name: /Escolher o que tocar$/ });
const song = () => screen.getByRole('heading', { level: 1 }).textContent;
const panel = () => within(screen.getByRole('group', { name: 'Escolher o que tocar' }));
const tunerBack = () =>
  new URL(
    screen.getByRole('link', { name: 'Abrir o afinador' }).getAttribute('href') ?? '',
    'https://cecilia.invalid',
  ).searchParams.get('back');

describe('playing only one moment (BR82)', () => {
  it('stays in the moment and says when it ends and what comes next', async () => {
    const user = await playRetreat({ momentOnly: true, initialItemKey: 'sm-1' });
    expect(picker().textContent).toContain('1 de 2 · Animação');
    expect(screen.queryByText('A seguir: Palestra')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    const last = song();
    expect(picker().textContent).toContain('2 de 2 · Animação');
    expect(screen.getByText('A seguir: Palestra')).toBeTruthy();

    // A tecla e o pedal não saem do momento.
    fireEvent.keyDown(window, { key: 'PageDown' });
    expect(song()).toBe(last);

    await user.click(screen.getByRole('button', { name: 'Próximo momento: Palestra' }));
    expect(picker().textContent).toContain('1 de 1 · Palestra');
  });

  it('comes back from the tuner to the same moment', async () => {
    await playRetreat({ momentOnly: true, initialItemKey: 'sm-2' });

    expect(tunerBack()).toMatch(/\?item=2&scope=moment$/);
  });

  it('opens the whole setlist and lets the musician choose a moment or a song', async () => {
    const user = await playRetreat();
    expect(picker().textContent).toContain('1 de 4 · Animação');

    await user.click(picker());
    expect(panel().getByRole('button', { name: /^Todo o repertório/, pressed: true })).toBeTruthy();
    await user.click(panel().getByRole('button', { name: /^Animação/ }));
    expect(screen.queryByRole('group', { name: 'Escolher o que tocar' })).toBeNull();
    expect(picker().textContent).toContain('1 de 2');

    await user.click(picker());
    const songs = within(panel().getByRole('list', { name: 'Músicas de Animação' }));
    const [, second] = songs.getAllByRole('button');
    const title = second?.textContent;
    await user.click(second as HTMLElement);
    expect(song()).toBe(title);

    await user.click(picker());
    await user.click(panel().getByRole('button', { name: /^Todo o repertório/ }));
    expect(song()).toBe(title);
    expect(picker().textContent).toContain('2 de 4');
    expect(tunerBack()).not.toContain('scope');
  });

  it('opens from the start of the whole setlist when the chosen song is gone', async () => {
    await playRetreat({ momentOnly: true, initialItemKey: 'gone' });

    expect(picker().textContent).toContain('1 de 4');
    expect(screen.getByText(/A música escolhida não está neste repertório/)).toBeTruthy();
  });
});
