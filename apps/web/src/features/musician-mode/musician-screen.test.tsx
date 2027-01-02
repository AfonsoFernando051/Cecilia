import { ApiError } from '@missa/api-client';
import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeFrames, fakePage } from '../../test/fake-page-scroll';
import { keyButton, openKeyPanel } from '../../test/open-key-panel';
import { renderApp } from '../../test/render-app';
import { chooseCapo } from '../../test/choose-capo';
import { chordDiagramsRegion, inChordSheet } from '../../test/chord-sheet-queries';
import { storeKeptUntil } from '../../test/offline-copy';
import { DownloadControl } from '../downloads/download-control';
import { MusicianScreen } from './musician-screen';

const { events } = MOCK_IDS;
const open = (initialItem?: number) =>
  renderApp(
    <MusicianScreen eventId={events.sundayMass} {...(initialItem ? { initialItem } : {})} />,
  );

const title = (name: string) => screen.findByRole('heading', { level: 1, name });

describe('MusicianScreen', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the first published item with its position, key and revision', async () => {
    await open();

    expect(await title('Luz da Manhã')).toBeTruthy();
    expect(screen.getByText('1 de 8')).toBeTruthy();
    expect(screen.getByText(/Revisão 1/)).toBeTruthy();
    expect((await keyButton()).textContent).toBe('Tom G');
    expect(inChordSheet().getByText('D/F#')).toBeTruthy();
  });

  it('goes back to the date it was opened from, also after the tuner (BR39)', async () => {
    await renderApp(
      <MusicianScreen eventId={events.sundayMass} openedFrom={events.nextSundayMass} />,
    );
    await title('Luz da Manhã');

    expect(screen.getByRole('link', { name: 'Sair do modo músico' }).getAttribute('href')).toBe(
      `/events/${events.nextSundayMass}`,
    );
    const tuner = new URL(
      screen.getByRole('link', { name: 'Abrir o afinador' }).getAttribute('href') ?? '',
      'https://cecilia.invalid',
    );
    expect(tuner.searchParams.get('back')).toBe(
      `/play/${events.sundayMass}?event=${events.nextSundayMass}&item=1`,
    );
  });

  it('lets each musician put a capo on the reading, without changing the key that sounds', async () => {
    const user = userEvent.setup();
    await open();
    await title('Luz da Manhã');

    await openKeyPanel(user);
    await chooseCapo(user, 'Capotraste', 2);

    expect(inChordSheet().getByText('C/E')).toBeTruthy();
    expect((screen.getByLabelText('Tom') as HTMLSelectElement).value).toBe('G');
    expect(screen.getByText('Tom G · Capotraste na 2ª casa · Toque em F')).toBeTruthy();
  });

  it('navigates with buttons and arrow keys within the edges', async () => {
    const user = userEvent.setup();
    await open();
    await title('Luz da Manhã');

    expect(screen.getByRole('button', { name: 'Anterior' })).toHaveProperty('disabled', true);
    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    expect(await title('Perdão, Senhor (exemplo)')).toBeTruthy();

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(await title('Luz da Manhã')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(await title('Aclamação de Exemplo')).toBeTruthy();
  });

  it('stops the auto scroll when moving to another song (BR38)', async () => {
    const page = fakePage();
    try {
      const screenFrames = fakeFrames();
      const user = userEvent.setup();
      await renderApp(<MusicianScreen eventId={events.sundayMass} />, {
        frames: screenFrames.frames,
      });
      await title('Luz da Manhã');
      await user.click(screen.getByRole('button', { name: 'Rolar automaticamente' }));
      screenFrames.advance(30);
      expect(page.scrolled()).toBeGreaterThan(0);

      await user.click(screen.getByRole('button', { name: 'Próxima' }));
      await title('Perdão, Senhor (exemplo)');
      screenFrames.advance(60);

      expect(page.scrolled()).toBe(0);
      expect(screen.getByRole('button', { name: 'Rolar automaticamente' })).toBeTruthy();
    } finally {
      page.restore();
      vi.restoreAllMocks();
    }
  });

  it('reads the whole song with the pedal before moving to the next one (BR82)', async () => {
    const page = fakePage(1500);
    const press = (key: string) => fireEvent.keyDown(document.body, { key });
    try {
      await renderApp(<MusicianScreen eventId={events.sundayMass} />);
      await title('Luz da Manhã');

      // `false`: a página não rola por conta própria, e a música seguinte abre no alto.
      expect(press('PageDown')).toBe(false);
      expect(page.scrolled()).toBeGreaterThan(0);
      expect(page.scrolled()).toBeLessThan(window.innerHeight);
      expect(screen.getByRole('heading', { name: 'Luz da Manhã' })).toBeTruthy();

      press('PageUp');
      expect(page.scrolled()).toBeLessThanOrEqual(0);

      press('PageDown');
      press('PageDown');
      expect(page.scrolled()).toBeGreaterThanOrEqual(1500 - window.innerHeight);
      press('PageDown');
      expect(await title('Perdão, Senhor (exemplo)')).toBeTruthy();
      expect(page.scrolled()).toBe(0);

      press('PageUp');
      expect(await title('Luz da Manhã')).toBeTruthy();
    } finally {
      page.restore();
      vi.restoreAllMocks();
    }
  });

  it('leaves the keys alone while a field has the focus', async () => {
    const user = userEvent.setup();
    await open();
    await title('Luz da Manhã');
    await openKeyPanel(user);

    expect(fireEvent.keyDown(screen.getByLabelText('Tom'), { key: 'PageDown' })).toBe(true);
    expect(await title('Luz da Manhã')).toBeTruthy();
  });

  it('starts at the requested item', async () => {
    await open(8);

    expect(await title('Envio')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Próxima' })).toHaveProperty('disabled', true);
  });

  it('transposes with a personal key without changing the shared setlist', async () => {
    const user = userEvent.setup();
    const { mock } = await open();
    await title('Luz da Manhã');

    await openKeyPanel(user);
    await user.selectOptions(screen.getByLabelText('Tom'), 'A');

    expect(inChordSheet().getByText('E/G#')).toBeTruthy();
    expect(screen.getByText(/Tom pessoal/)).toBeTruthy();
    expect((await mock.client.setlists.get(events.sundayMass)).published?.items[0]?.eventKey).toBe(
      'G',
    );

    await user.click(screen.getByRole('button', { name: 'Voltar ao tom do evento' }));
    expect(inChordSheet().getByText('D/F#')).toBeTruthy();
    expect(screen.queryByText(/Tom pessoal/)).toBeNull();
  });

  it('adjusts the font size and hides chords', async () => {
    const user = userEvent.setup();
    const { container } = await open();
    await title('Luz da Manhã');
    const sheet = () => container.querySelector<HTMLElement>('.chord-sheet');
    const before = sheet()?.style.getPropertyValue('--sheet-font-size');

    await user.click(screen.getByRole('button', { name: 'Aumentar fonte' }));
    expect(sheet()?.style.getPropertyValue('--sheet-font-size')).not.toBe(before);

    await user.click(screen.getByRole('button', { name: 'Ajustes de leitura' }));
    await user.click(screen.getByRole('checkbox', { name: 'Mostrar acordes' }));
    expect(sheet()?.className).toContain('chords-hidden');
  });

  // Um "Aa" parecia mudar só o tamanho da letra (DEM-097).
  it('marks the settings with a gear, since they go beyond the text size', async () => {
    await open();
    await title('Luz da Manhã');

    const button = screen.getByRole('button', { name: 'Ajustes de leitura' });

    expect(button.querySelector('svg.lucide-settings')).toBeTruthy();
  });

  it('draws the chords above the sheet and hides them with their own switch', async () => {
    const user = userEvent.setup();
    await open();
    await title('Luz da Manhã');

    expect(chordDiagramsRegion()).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Ajustes de leitura' }));
    await user.click(screen.getByRole('checkbox', { name: 'Mostrar desenhos dos acordes' }));

    expect(chordDiagramsRegion()).toBeNull();
    expect(inChordSheet().getByText('D/F#')).toBeTruthy();
  });

  it('uses its own theme, dark by default, without changing the app theme', async () => {
    const user = userEvent.setup();
    const { container } = await open();
    await title('Luz da Manhã');
    const stage = () => container.querySelector('[data-testid="stage"]');

    expect(stage()?.className).toContain('dark');
    const appTheme = document.documentElement.className;
    await user.click(screen.getByRole('button', { name: 'Ajustes de leitura' }));
    await user.click(screen.getByRole('button', { name: 'Usar tema claro' }));

    expect(stage()?.className).toContain('light');
    expect(document.documentElement.className).toBe(appTheme);
  });

  it('asks the page behind the stage to follow its light or dark', async () => {
    const user = userEvent.setup();
    const { container } = await open();
    await title('Luz da Manhã');
    const stage = () => container.querySelector<HTMLElement>('[data-testid="stage"]');

    expect(stage()?.dataset.canvas).toBe('dark');
    await user.click(screen.getByRole('button', { name: 'Ajustes de leitura' }));
    await user.click(screen.getByRole('button', { name: 'Usar tema claro' }));

    expect(stage()?.dataset.canvas).toBe('light');
  });

  it('enters full screen when the browser supports it', async () => {
    const user = userEvent.setup();
    const requestFullscreen = vi.fn().mockResolvedValue(undefined);
    document.documentElement.requestFullscreen = requestFullscreen;
    await open();
    await title('Luz da Manhã');

    await user.click(screen.getByRole('button', { name: 'Ajustes de leitura' }));
    // O botão só aparece depois que o navegador é consultado, num efeito após o título.
    await user.click(await screen.findByRole('button', { name: 'Tela cheia' }));

    expect(requestFullscreen).toHaveBeenCalled();
    delete (document.documentElement as { requestFullscreen?: unknown }).requestFullscreen;
  });

  it('hides the controls in focus mode but keeps the position and moment', async () => {
    const user = userEvent.setup();
    await open();
    await title('Luz da Manhã');

    await user.click(screen.getByRole('button', { name: 'Modo foco' }));

    expect(screen.queryByRole('button', { name: 'Aumentar fonte' })).toBeNull();
    expect(screen.getByText('1 de 8')).toBeTruthy();
    expect(screen.getByText('Entrada')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Mostrar controles' }));
    expect(screen.getByRole('button', { name: 'Aumentar fonte' })).toBeTruthy();
  });

  it('opens the tuner with a way back to the same song', async () => {
    const user = userEvent.setup();
    await open();
    await title('Luz da Manhã');
    const tuner = () => screen.getByRole('link', { name: 'Abrir o afinador' });
    const backTo = (item: number) =>
      `/tuner?back=${encodeURIComponent(`/play/${events.sundayMass}?item=${item}`)}`;
    expect(tuner().getAttribute('href')).toBe(backTo(1));

    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    await title('Perdão, Senhor (exemplo)');

    expect(tuner().getAttribute('href')).toBe(backTo(2));
  });

  it('opens the tuner from the copies of the device with a way back to them', async () => {
    await renderApp(<MusicianScreen eventId={events.sundayMass} fromOfflineCopies />);
    await title('Luz da Manhã');

    expect(screen.getByRole('link', { name: 'Abrir o afinador' }).getAttribute('href')).toBe(
      `/tuner?back=${encodeURIComponent(`/offline?event=${events.sundayMass}&item=1`)}`,
    );
  });

  it('links back to the event', async () => {
    await open();
    await title('Luz da Manhã');

    expect(screen.getByRole('link', { name: 'Sair do modo músico' }).getAttribute('href')).toBe(
      `/events/${events.sundayMass}`,
    );
  });

  it('keeps the screen awake while open', async () => {
    const release = vi.fn().mockResolvedValue(undefined);
    const request = vi.fn().mockResolvedValue({ release });
    vi.stubGlobal('navigator', { ...navigator, wakeLock: { request } });

    const view = await open();
    await title('Luz da Manhã');
    await waitFor(() => expect(request).toHaveBeenCalledWith('screen'));

    await act(async () => view.unmount());
    await waitFor(() => expect(release).toHaveBeenCalled());
  });

  it('reads the downloaded copy without network and says so', async () => {
    const user = userEvent.setup();
    const Harness = () => (
      <>
        <DownloadControl eventId={events.sundayMass} publishedRevision={1} />
        <MusicianScreen eventId={events.sundayMass} />
      </>
    );
    const { mock } = await renderApp(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Baixar repertório (simulado)' }));
    await screen.findByText(/Baixado · revisão 1/, undefined, { timeout: 3000 });

    mock.controls.set({ offline: true });

    expect(await screen.findByText(/Cópia baixada/)).toBeTruthy();
    expect(await title('Luz da Manhã')).toBeTruthy();
  });

  it('explains that offline reading needs a previous download', async () => {
    await renderApp(<MusicianScreen eventId={events.sundayMass} />, {
      setup: async (m) => m.controls.set({ offline: true }),
    });

    expect(await screen.findByText(/Baixe o repertório antes/)).toBeTruthy();
  });

  it('explains when nothing was published', async () => {
    await renderApp(<MusicianScreen eventId={events.nextSundayMass} />);

    expect(await screen.findByText('Nenhum repertório publicado')).toBeTruthy();
  });
});

/** O conteúdo não chega, mas a conta já é conhecida; sem identidade guardada, ela some. */
const contentUnreachable = async ({ client }: MockApiClient) => {
  client.offline.manifest = async () => {
    throw new ApiError('network');
  };
};

/** A primeira leitura do servidor funciona, mas renovar depois não: a cópia segue vencida. */
const renewalFails = async ({ client }: MockApiClient) => {
  const read = client.offline.manifest.bind(client.offline);
  let asked = 0;
  client.offline.manifest = (eventId) =>
    (asked += 1) === 1 ? read(eventId) : Promise.reject(new ApiError('server'));
};

describe('MusicianScreen with a copy kept on the device (DEM-006, BR12)', () => {
  const expired = '2026-11-30T11:59:59.999Z';
  const valid = '2026-12-07T12:00:00.000Z';

  it('plays the kept copy without network while it is valid', async () => {
    renderApp(<MusicianScreen eventId={events.sundayMass} />, {
      offlineStore: await storeKeptUntil(events.sundayMass, valid),
      setup: contentUnreachable,
    });

    expect(await title('Canção da cópia')).toBeTruthy();
    expect(screen.getByText('Cópia baixada')).toBeTruthy();
  });

  it('opens the chosen song, and not the one in its place in the copy (RF46)', async () => {
    renderApp(<MusicianScreen eventId={events.sundayMass} initialItemKey="sm-2" />, {
      offlineStore: await storeKeptUntil(events.sundayMass, valid),
    });

    expect(await title('Perdão, Senhor (exemplo)')).toBeTruthy();
    expect(screen.queryByText(/não está/)).toBeNull();
  });

  it('says that the chosen song is not in the copy, without network to read it', async () => {
    renderApp(<MusicianScreen eventId={events.sundayMass} initialItemKey="sm-2" />, {
      offlineStore: await storeKeptUntil(events.sundayMass, valid),
      setup: contentUnreachable,
    });

    expect(await title('Canção da cópia')).toBeTruthy();
    expect(
      screen.getByText(
        'A música escolhida não está na cópia baixada. O modo músico abriu na primeira.',
      ),
    ).toBeTruthy();
  });

  it('says that the chosen song left the setlist', async () => {
    await renderApp(<MusicianScreen eventId={events.sundayMass} initialItemKey="gone" />);

    expect(await title('Luz da Manhã')).toBeTruthy();
    expect(
      screen.getByText(
        'A música escolhida não está neste repertório. O modo músico abriu na primeira.',
      ),
    ).toBeTruthy();
  });

  it('blocks a copy past its validity when there is no network, until it is renewed', async () => {
    renderApp(<MusicianScreen eventId={events.sundayMass} />, {
      offlineStore: await storeKeptUntil(events.sundayMass, expired),
      setup: contentUnreachable,
    });

    expect(await screen.findByText(/A cópia baixada venceu em 30 de novembro/)).toBeTruthy();
    expect(screen.getByText(/Conecte-se para renovar/)).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 1, name: 'Canção da cópia' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });

  it('reads from the server, and offers to renew, when the copy is past its validity and the renewal failed', async () => {
    renderApp(<MusicianScreen eventId={events.sundayMass} />, {
      offlineStore: await storeKeptUntil(events.sundayMass, expired),
      setup: renewalFails,
    });

    expect(await title('Luz da Manhã')).toBeTruthy();
    expect(screen.getByText(/Cópia baixada vencida/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Renovar download' })).toBeTruthy();
  });
});
