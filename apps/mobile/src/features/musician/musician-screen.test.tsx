import { ApiError } from '@missa/api-client';
import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { nativeTheme } from '@missa/design-tokens';
import { fireEvent, screen, within } from '@testing-library/react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { View } from 'react-native';
import { fakeFrames, measureSheet } from '../../test/fake-frames';
import { storeKeptUntil } from '../../test/offline-copy';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { DownloadControl } from '../downloads/download-control';
import { MusicianScreen } from './musician-screen';

const { events } = MOCK_IDS;
const open = (initialItem?: number) =>
  renderApp(
    <MusicianScreen eventId={events.sundayMass} {...(initialItem ? { initialItem } : {})} />,
  );
const first = () => screen.findByText('Luz da Manhã');
const press = (label: string) => fireEvent.press(screen.getByLabelText(label));
const stage = () => screen.getByTestId('stage');

describe('MusicianScreen', () => {
  it('lets each musician put a capo on the reading, without changing the key that sounds', async () => {
    await open();
    await first();

    await press('Capotraste · Sem capotraste');
    await fireEvent.press(screen.getByRole('radio', { name: '2ª casa' }));

    expect(await screen.findByText('Tom G · Capotraste na 2ª casa · Toque em F')).toBeTruthy();
    expect(screen.getAllByText('C/E').length).toBeGreaterThan(0);
  });

  it('shows the first published item with position, moment, key and revision', async () => {
    await open();
    await first();

    expect(screen.getByText('1 de 8')).toBeTruthy();
    expect(screen.getByText('Entrada')).toBeTruthy();
    expect(screen.getByText(/Revisão 1/)).toBeTruthy();
    expect(screen.getByLabelText('Tom: G. Escolher outro tom')).toBeTruthy();
    expect(screen.getByText('D/F#')).toBeTruthy();
  });

  it('moves between items within the edges', async () => {
    await open();
    await first();
    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();

    await fireEvent.press(screen.getByRole('button', { name: 'Próxima' }));

    expect(screen.getByText('Perdão, Senhor (exemplo)')).toBeTruthy();
    expect(screen.getByText('2 de 8')).toBeTruthy();
  });

  it('stops the auto scroll when moving to another song (BR38)', async () => {
    const screenFrames = fakeFrames();
    await renderApp(<MusicianScreen eventId={MOCK_IDS.events.sundayMass} />, {
      frames: screenFrames.frames,
    });
    await screen.findByText('Luz da Manhã');
    const first = await measureSheet();
    await press('Rolar automaticamente');
    await screenFrames.advance(30);
    expect(first.scrolled()).toBeGreaterThan(0);

    await fireEvent.press(screen.getByRole('button', { name: 'Próxima' }));
    await screen.findByText('Perdão, Senhor (exemplo)');
    const second = await measureSheet();
    await screenFrames.advance(60);

    expect(screen.getByLabelText('Rolar automaticamente')).toBeTruthy();
    expect(second.scrolled()).toBe(0);
  });

  it('starts at the requested item', async () => {
    await open(8);

    expect(await screen.findByText('Envio')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Próxima' })).toBeDisabled();
  });

  it('transposes with a personal key and restores the event key', async () => {
    const { mock } = await open();
    await first();

    await press('Subir meio tom');
    expect(screen.getByText(/Tom pessoal \(evento: G\)/)).toBeTruthy();
    expect((await mock.client.setlists.get(events.sundayMass)).published?.items[0]?.eventKey).toBe(
      'G',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar ao tom do evento' }));

    expect(screen.queryByText(/Tom pessoal/)).toBeNull();
    expect(screen.getByText('D/F#')).toBeTruthy();
  });

  // Um "Aa" parecia mudar só o tamanho da letra (DEM-097).
  it('marks the settings with a gear, since they go beyond the text size', async () => {
    await open();
    await first();

    const button = within(screen.getByRole('button', { name: 'Ajustes de leitura' }));
    const icon = button.getByTestId('button-icon', { includeHiddenElements: true });
    expect(icon).toHaveProp('className', expect.stringMatching(/(^| )lucide-settings( |$)/));
  });

  it('adjusts the text size and hides the chords', async () => {
    await open();
    await first();
    await press('Ajustes de leitura');

    await press('Aumentar fonte');
    expect(screen.getByText('D/F#')).toHaveStyle({ fontSize: 20 });
    await fireEvent(screen.getByLabelText('Mostrar acordes'), 'valueChange', false);

    expect(screen.queryByText('D/F#')).toBeNull();
  });

  it('draws the chords above the sheet and hides them with their own switch', async () => {
    await open();
    await first();
    await press('Ajustes de leitura');

    expect(screen.getByLabelText('Acordes da música')).toBeTruthy();
    await fireEvent(screen.getByLabelText('Mostrar desenhos dos acordes'), 'valueChange', false);

    expect(screen.queryByLabelText('Acordes da música')).toBeNull();
    expect(screen.getByText('D/F#')).toBeTruthy();
  });

  it('uses its own theme, dark by default', async () => {
    await open();
    await first();
    expect(stage()).toHaveStyle({ backgroundColor: nativeTheme('dark').colors.background });

    await press('Ajustes de leitura');
    await press('Usar tema claro');

    expect(stage()).toHaveStyle({ backgroundColor: nativeTheme('light').colors.background });
  });

  it('colors the chord switch with the palette of the stage', async () => {
    await open();
    await first();

    await press('Ajustes de leitura');

    expect(screen.getByLabelText('Mostrar acordes').props.onTintColor).toBe(
      nativeTheme('dark').colors.primary,
    );
  });

  it('keeps position and moment in focus mode', async () => {
    await open();
    await first();

    await press('Ajustes de leitura');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar no modo foco' }));
    expect(screen.queryByLabelText('Ajustes de leitura')).toBeNull();
    expect(screen.getByText('1 de 8')).toBeTruthy();
    expect(screen.getByText('Entrada')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar controles' }));

    expect(screen.getByLabelText('Ajustes de leitura')).toBeTruthy();
  });

  it('keeps the screen awake and offers a way out', async () => {
    await open();
    await first();

    expect(useKeepAwake).toHaveBeenCalled();
    await press('Sair do modo músico');
    expect(router.back).toHaveBeenCalled();
  });

  it('opens the tuner over the song, which stays underneath to come back to', async () => {
    await open();
    await first();

    await press('Abrir o afinador');

    // Empilhar, e não trocar: voltar do afinador devolve esta tela, na mesma música.
    expect(router.push).toHaveBeenCalledWith('/tuner');
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('tells which song was on the stage when the tuner opens elsewhere', async () => {
    const onOpenTuner = jest.fn();
    await renderApp(<MusicianScreen eventId={events.sundayMass} onOpenTuner={onOpenTuner} />);
    await first();

    await fireEvent.press(screen.getByRole('button', { name: 'Próxima' }));
    await press('Abrir o afinador');

    expect(onOpenTuner).toHaveBeenCalledWith(2, false);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('leaves the tuner out of focus mode, with the other controls', async () => {
    await open();
    await first();

    await press('Ajustes de leitura');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar no modo foco' }));

    expect(screen.queryByLabelText('Abrir o afinador')).toBeNull();
  });

  it('reads the downloaded copy', async () => {
    const { mock } = await renderApp(
      <View>
        <DownloadControl eventId={events.sundayMass} publishedRevision={1} />
        <MusicianScreen eventId={events.sundayMass} />
      </View>,
    );
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Baixar repertório (simulado)' }),
    );
    await screen.findByText(/Baixado · revisão 1/);

    mock.controls.set({ offline: true });

    expect(await screen.findByText('Cópia baixada')).toBeTruthy();
    expect(await first()).toBeTruthy();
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

describe('MusicianScreen with a copy kept on the device (DEM-006, BR12)', () => {
  const expired = '2026-11-30T11:59:59.999Z';
  const valid = '2026-12-07T12:00:00.000Z';
  /** O conteúdo não chega, mas a conta já é conhecida; sem identidade guardada, ela some. */
  const contentUnreachable = async ({ client }: MockApiClient) => {
    client.offline.manifest = async () => {
      throw new ApiError('network');
    };
  };

  it('plays the kept copy without network while it is valid', async () => {
    await renderApp(<MusicianScreen eventId={events.sundayMass} />, {
      offlineStore: await storeKeptUntil(events.sundayMass, valid),
      setup: contentUnreachable,
    });

    expect(await screen.findByText('Canção da cópia')).toBeTruthy();
    expect(screen.getByText('Cópia baixada')).toBeTruthy();
  });

  it('opens the chosen song, and not the one in its place in the copy (RF46)', async () => {
    await renderApp(<MusicianScreen eventId={events.sundayMass} initialItemKey="sm-2" />, {
      offlineStore: await storeKeptUntil(events.sundayMass, valid),
    });

    expect(await screen.findByText('Perdão, Senhor (exemplo)')).toBeTruthy();
    expect(screen.queryByText(/não está/)).toBeNull();
  });

  it('says that the chosen song is not in the copy, without network to read it', async () => {
    await renderApp(<MusicianScreen eventId={events.sundayMass} initialItemKey="sm-2" />, {
      offlineStore: await storeKeptUntil(events.sundayMass, valid),
      setup: contentUnreachable,
    });

    expect(await screen.findByText('Canção da cópia')).toBeTruthy();
    expect(
      screen.getByText(
        'A música escolhida não está na cópia baixada. O modo músico abriu na primeira.',
      ),
    ).toBeTruthy();
  });

  it('says that the chosen song left the setlist', async () => {
    await renderApp(<MusicianScreen eventId={events.sundayMass} initialItemKey="gone" />);

    expect(await first()).toBeTruthy();
    expect(
      screen.getByText(
        'A música escolhida não está neste repertório. O modo músico abriu na primeira.',
      ),
    ).toBeTruthy();
  });

  it('blocks a copy past its validity when there is no network, until it is renewed', async () => {
    await renderApp(<MusicianScreen eventId={events.sundayMass} />, {
      offlineStore: await storeKeptUntil(events.sundayMass, expired),
      setup: contentUnreachable,
    });

    expect(await screen.findByText(/A cópia baixada venceu em 30 de novembro/)).toBeTruthy();
    expect(screen.getByText(/Conecte-se para renovar/)).toBeTruthy();
    expect(screen.queryByText('Canção da cópia')).toBeNull();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });

  it('reads from the server and offers to renew when automatic renewal fails', async () => {
    await renderApp(<MusicianScreen eventId={events.sundayMass} />, {
      offlineStore: await storeKeptUntil(events.sundayMass, expired),
      setup: async ({ client }) => {
        const read = client.offline.manifest.bind(client.offline);
        let asked = 0;
        client.offline.manifest = (eventId) =>
          (asked += 1) === 1 ? read(eventId) : Promise.reject(new ApiError('server'));
      },
    });

    expect(await screen.findByText('Luz da Manhã')).toBeTruthy();
    expect(screen.getByText(/Cópia baixada vencida/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Renovar download' })).toBeTruthy();
  });
});
