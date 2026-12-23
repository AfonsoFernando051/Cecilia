import { dialAngle, dialPoint } from '@missa/app-core';
import { pseudoMessages, ptBR, textsOutsideTheCatalog } from '@missa/i18n';
import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { AccessibilityInfo } from 'react-native';
import { fakeMicrophone, visibleApp } from '../../test/fake-microphone';
import { renderApp } from '../../test/render-app';
import { router } from '../../test/router-mock';
import { screenTexts } from '../../test/screen-texts';
import { items } from '../../test/secure-store-mock';
import { DIAL_CENTER, DIAL_RADIUS } from './tuner-reading';
import { TunerScreen } from './tuner-screen';

const GUITAR = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];

async function openTuner(
  options: { messages?: typeof ptBR; onBack?: () => void; asksFirst?: boolean } = {},
) {
  const microphone = fakeMicrophone({ asksFirst: options.asksFirst ?? false });
  const view = await renderApp(<TunerScreen onBack={options.onBack} />, {
    microphone: microphone.source,
    appVisibility: visibleApp,
    messages: options.messages,
  });
  return { microphone, view };
}

/** O afinador aberto, com o microfone permitido. */
async function listening() {
  const tuner = await openTuner();
  await tuner.microphone.allow();
  return tuner;
}

const reading = () => within(screen.getByTestId('tuner-reading'));
const strings = () => screen.queryAllByRole('togglebutton');
const string = (name: string) => screen.getByRole('togglebutton', { name });
const stringNames = () =>
  strings().map((button) => within(button).getByText(/^[A-G]/).props.children);

async function choose(field: string, option: string) {
  await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${field}:`) }));
  await fireEvent.press(screen.getByRole('radio', { name: option }));
}

const spoken = () => jest.mocked(AccessibilityInfo.announceForAccessibility).mock.calls.flat();

beforeEach(() => {
  jest.mocked(AccessibilityInfo.announceForAccessibility).mockClear();
  jest.mocked(useKeepAwake).mockClear();
});

describe('TunerScreen opening', () => {
  it('asks for the microphone only when opened and says what it is for', async () => {
    const { microphone } = await openTuner();

    expect(screen.getByRole('header', { name: 'Afinador' })).toBeTruthy();
    expect(microphone.start).toHaveBeenCalledTimes(1);
    expect(
      screen.getByText(/O som é analisado no aparelho e nunca é gravado nem enviado/),
    ).toBeTruthy();
    expect(reading().getByText('Abrindo o microfone…')).toBeTruthy();
  });

  it('explains the microphone before the system asks, and opens it on the tap', async () => {
    const { microphone } = await openTuner({ asksFirst: true });

    expect(screen.getByText(/nunca é gravado nem enviado/)).toBeTruthy();
    expect(reading().getByText(ptBR.tuner.explaining)).toBeTruthy();
    expect(spoken()).toEqual([ptBR.tuner.explaining]);
    expect(microphone.start).not.toHaveBeenCalled();

    await fireEvent.press(reading().getByRole('button', { name: 'Permitir microfone' }));
    expect(microphone.start).toHaveBeenCalledTimes(1);
    await microphone.allow();
    await microphone.play(110);
    expect(reading().getByText('Afinado')).toBeTruthy();
  });

  it('starts with the guitar and its strings, asking for a string', async () => {
    await listening();

    expect(screen.getByRole('button', { name: 'Instrumento: Violão e guitarra' })).toBeTruthy();
    expect(stringNames()).toEqual(GUITAR);
    expect(string('E2, Mi 2')).toBeTruthy();
    expect(reading().getByText('Toque uma corda')).toBeTruthy();
  });

  it('offers every instrument of the decision and the chromatic mode', async () => {
    await openTuner();

    await fireEvent.press(screen.getByRole('button', { name: 'Instrumento: Violão e guitarra' }));

    expect(
      screen.getAllByRole('radio').map((option) => within(option).getByText(/.+/).props.children),
    ).toEqual([
      'Violão e guitarra',
      'Baixo de 4 cordas',
      'Baixo de 5 cordas',
      'Cavaquinho',
      'Ukulele',
      'Violino',
      'Cromático',
    ]);
  });

  it('offers the A4 from 430 to 450 Hz, starting at 440 Hz', async () => {
    await openTuner();

    await fireEvent.press(screen.getByRole('button', { name: 'Lá de referência: 440 Hz' }));
    const options = screen
      .getAllByRole('radio')
      .map((option) => within(option).getByText(/Hz$/).props.children);

    expect(options).toHaveLength(21);
    expect([options.at(0), options.at(-1)]).toEqual(['430 Hz', '450 Hz']);
    expect(screen.getByRole('radio', { name: '440 Hz' })).toBeChecked();
  });

  it('stops the microphone when the person leaves the tuner', async () => {
    const { microphone, view } = await listening();

    await view.unmount();

    expect(microphone.stop()).toHaveBeenCalledTimes(1);
  });

  it('keeps the screen on only while it listens', async () => {
    const { microphone } = await openTuner();
    expect(useKeepAwake).not.toHaveBeenCalled();

    await microphone.allow();

    expect(useKeepAwake).toHaveBeenCalled();
  });
});

describe('TunerScreen reading a string', () => {
  it('says an A2 at 110 Hz is in tune and marks the string', async () => {
    const { microphone } = await listening();

    await microphone.play(110);

    expect(reading().getByText('A2')).toBeTruthy();
    expect(reading().getByText('0 cents')).toBeTruthy();
    expect(reading().getByText('Afinado')).toBeTruthy();
    expect(string('A2, Lá 2')).toBeSelected();
    expect(string('E2, Mi 2')).not.toBeSelected();
  });

  it('asks to tighten an A2 at 108 Hz', async () => {
    const { microphone } = await listening();

    await microphone.play(108);

    expect(reading().getByText('A2')).toBeTruthy();
    expect(reading().getByText('−32 cents')).toBeTruthy();
    expect(reading().getByText('Aperte a corda')).toBeTruthy();
  });

  it('puts the needle where the measured deviation is', async () => {
    const { microphone } = await listening();

    await microphone.play(108);

    // 108 Hz fica 31,8 cents abaixo do Lá 2: o marcador vai 31,8/50 da meia-volta para a esquerda.
    const needle = reading().getByTestId('tuner-needle', { includeHiddenElements: true });
    const expected = dialPoint(dialAngle(-31.8), DIAL_RADIUS, DIAL_CENTER);
    expect(Number(needle.props.cx)).toBeCloseTo(expected.x, 0);
  });

  it('asks to loosen an A2 at 112 Hz', async () => {
    const { microphone } = await listening();

    await microphone.play(112);

    expect(reading().getByText('+31 cents')).toBeTruthy();
    expect(reading().getByText('Afrouxe a corda')).toBeTruthy();
  });

  it('tunes the low string of a four-string bass', async () => {
    const { microphone } = await listening();

    await choose('Instrumento', 'Baixo de 4 cordas');
    await microphone.play(41.2, 1);

    expect(stringNames()).toEqual(['E1', 'A1', 'D2', 'G2']);
    expect(reading().getByText('E1')).toBeTruthy();
    expect(reading().getByText('Afinado')).toBeTruthy();
  });

  it('shows the five strings of the five-string bass', async () => {
    await listening();

    await choose('Instrumento', 'Baixo de 5 cordas');

    expect(stringNames()).toEqual(['B0', 'E1', 'A1', 'D2', 'G2']);
  });

  it('reads any note in the chromatic mode, with no strings', async () => {
    const { microphone } = await listening();

    await choose('Instrumento', 'Cromático');
    expect(reading().getByText('Toque uma nota')).toBeTruthy();
    await microphone.play(108);

    expect(strings()).toEqual([]);
    expect(screen.queryByText('Cordas')).toBeNull();
    expect(reading().getByText('A2')).toBeTruthy();
    expect(reading().getByText('Abaixo da nota')).toBeTruthy();
  });

  it('measures against the string the person taps, until it is tapped again', async () => {
    const { microphone } = await listening();
    const pin = () =>
      within(string('E2, Mi 2')).queryByTestId('tuner-string-locked', {
        includeHiddenElements: true,
      });

    await fireEvent.press(string('E2, Mi 2'));
    await microphone.play(110);

    expect(string('E2, Mi 2')).toHaveProp(
      'accessibilityState',
      expect.objectContaining({ checked: true }),
    );
    // Além da cor, um alfinete marca a corda fixada.
    expect(pin()).toHaveProp('className', expect.stringMatching(/(^| )lucide-pin( |$)/));
    expect(reading().getByText('E2')).toBeTruthy();
    expect(reading().getByText('Afrouxe a corda')).toBeTruthy();

    await fireEvent.press(string('E2, Mi 2'));
    await microphone.play(110);

    expect(string('E2, Mi 2')).toHaveProp(
      'accessibilityState',
      expect.objectContaining({ checked: false }),
    );
    expect(pin()).toBeNull();
    expect(reading().getByText('A2')).toBeTruthy();
  });

  it('forgets the fixed string when the instrument changes', async () => {
    const { microphone } = await listening();
    await fireEvent.press(string('E2, Mi 2'));

    await choose('Instrumento', 'Baixo de 4 cordas');
    await microphone.play(55, 1);

    expect(strings().map((button) => button.props.accessibilityState?.checked)).toEqual([
      false,
      false,
      false,
      false,
    ]);
    expect(reading().getByText('A1')).toBeTruthy();
  });

  it('measures against the A4 the person chose and keeps it on the device', async () => {
    const { microphone } = await listening();

    await choose('Lá de referência', '432 Hz');
    await microphone.play(110);

    // Com Lá 4 em 432 Hz, o Lá 2 é 108 Hz: 110 Hz fica 32 cents acima.
    expect(reading().getByText('+32 cents')).toBeTruthy();
    expect(items.get('missa.tuner.referenceA4')).toBe('432');
  });

  it('opens with the A4 kept on the device', async () => {
    items.set('missa.tuner.referenceA4', '432');
    const { microphone } = await listening();

    await microphone.play(110);

    expect(screen.getByRole('button', { name: 'Lá de referência: 432 Hz' })).toBeTruthy();
    expect(reading().getByText('+32 cents')).toBeTruthy();
  });

  it('tells a screen reader the note and the action', async () => {
    const { microphone } = await listening();

    await microphone.play(110);

    expect(spoken()).toEqual(['Lá 2, na nota. Afinado.']);
  });

  it('does not speak again before 1.5 s, even when the reading changes', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate'] });
    try {
      const { microphone } = await listening();

      await microphone.play(110);
      await microphone.play(108);
      expect(spoken()).toEqual(['Lá 2, na nota. Afinado.']);

      await act(async () => jest.advanceTimersByTime(1500));

      expect(spoken()).toEqual([
        'Lá 2, na nota. Afinado.',
        'Lá 2, 32 cents abaixo. Aperte a corda.',
      ]);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('TunerScreen when the microphone does not open', () => {
  it('explains a refusal and asks again on the tap', async () => {
    const { microphone } = await openTuner();

    await microphone.refuse('denied');

    expect(
      screen.getByRole('alert', { name: 'Para afinar, permita o uso do microfone.' }),
    ).toBeTruthy();
    expect(spoken()).toEqual(['Para afinar, permita o uso do microfone.']);
    // A ajuda do navegador é só da web.
    expect(screen.queryByText(/libere o microfone para este site/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Abrir configurações' })).toBeNull();
    await fireEvent.press(reading().getByRole('button', { name: 'Permitir microfone' }));
    expect(microphone.start).toHaveBeenCalledTimes(2);
  });

  it('opens the settings of the device when the system no longer asks', async () => {
    const { microphone } = await openTuner();

    await microphone.refuse('blocked');

    expect(
      screen.getByRole('alert', {
        name: 'O microfone está bloqueado para a Cecília. Libere nas configurações do aparelho.',
      }),
    ).toBeTruthy();
    await fireEvent.press(reading().getByRole('button', { name: 'Abrir configurações' }));
    expect(microphone.openSettings).toHaveBeenCalledTimes(1);
    await fireEvent.press(reading().getByRole('button', { name: 'Tentar de novo' }));
    await microphone.allow();
    await microphone.play(110);
    expect(reading().getByText('Afinado')).toBeTruthy();
  });

  it.each([
    ['no-microphone', 'Nenhum microfone foi encontrado neste aparelho.'],
    ['busy', 'O microfone está em uso por outro app. Feche-o e tente de novo.'],
  ] as const)('offers to try again when %s', async (failure, message) => {
    const { microphone } = await openTuner();

    await microphone.refuse(failure);

    expect(screen.getByRole('alert', { name: message })).toBeTruthy();
    expect(reading().getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Abrir configurações' })).toBeNull();
  });

  it('only explains when the device cannot use the microphone here', async () => {
    const { microphone } = await openTuner();

    await microphone.refuse('unsupported');

    expect(
      screen.getByRole('alert', {
        name: 'Este aparelho ou navegador não permite usar o microfone aqui.',
      }),
    ).toBeTruthy();
    expect(reading().queryAllByRole('button')).toEqual([]);
  });

  it('does not keep the screen on without the microphone', async () => {
    const { microphone } = await openTuner();

    await microphone.refuse('denied');

    expect(useKeepAwake).not.toHaveBeenCalled();
  });
});

describe('TunerScreen way back', () => {
  it('goes back to the screen that opened it', async () => {
    await openTuner();

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('goes back the way it is given, as in the copies without network', async () => {
    const onBack = jest.fn();
    await openTuner({ onBack });

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(router.back).not.toHaveBeenCalled();
  });
});

describe('TunerScreen in another language', () => {
  it('takes every text from the catalog', async () => {
    const { microphone } = await openTuner({ messages: pseudoMessages(ptBR) });
    await microphone.allow();

    await microphone.play(110);

    // As notas em letras (A2, E2…) e os números não se traduzem.
    expect(textsOutsideTheCatalog(screenTexts(screen.toJSON()), [...GUITAR, 'A2'])).toEqual([]);
  });

  it('takes the failure from the catalog too', async () => {
    const { microphone } = await openTuner({ messages: pseudoMessages(ptBR) });

    await microphone.refuse('blocked');

    expect(textsOutsideTheCatalog(screenTexts(screen.toJSON()), [...GUITAR])).toEqual([]);
  });
});
