import type { MinistryEvent } from '@missa/domain';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { WarmupSuggestion } from './warmup-suggestion';

const MASS = {
  id: 'mass',
  title: 'Missa vespertina',
  startsAt: '2026-12-19T22:30:00.000Z',
  status: 'scheduled',
} as MinistryEvent;

const showAt = (iso: string) =>
  renderApp(<WarmupSuggestion events={[MASS]} />, { clock: () => new Date(iso) });

const card = () => screen.queryByRole('region', { name: 'Sugestão de aquecimento' });

describe('WarmupSuggestion', () => {
  beforeEach(() => localStorage.clear());

  it('invites to warm up the voice within the hour before the event', async () => {
    await showAt('2026-12-19T21:42:00.000Z');

    expect(card()).toBeTruthy();
    expect(screen.getByText('Começa em 48 min')).toBeTruthy();
    expect(screen.getByText('Aqueça a voz para Missa vespertina')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Começar aquecimento' }).getAttribute('href')).toBe(
      '/warmup/before-event?event=mass',
    );
  });

  it('stays hidden more than one hour before the event', async () => {
    await showAt('2026-12-19T21:00:00.000Z');

    expect(card()).toBeNull();
  });

  it('is gone once the event starts', async () => {
    await showAt('2026-12-19T22:31:00.000Z');

    expect(card()).toBeNull();
  });

  it('leaves this event alone after "Agora não", and remembers it', async () => {
    const user = userEvent.setup();
    const { unmount } = await showAt('2026-12-19T22:00:00.000Z');

    await user.click(screen.getByRole('button', { name: 'Agora não' }));
    expect(card()).toBeNull();
    unmount();

    await showAt('2026-12-19T22:10:00.000Z');
    expect(card()).toBeNull();
  });

  it('respects who turned the suggestion off', async () => {
    localStorage.setItem('@app:warmup:v1', JSON.stringify({ suggest: false }));
    await showAt('2026-12-19T22:00:00.000Z');

    expect(card()).toBeNull();
  });
});
