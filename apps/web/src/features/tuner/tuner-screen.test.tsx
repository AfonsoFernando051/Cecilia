import { pseudoMessages, ptBR, textsOutsideTheCatalog } from '@missa/i18n';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeMicrophone, visibleTab } from '../../test/fake-microphone';
import { setLocation } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { screenTexts } from '../../test/screen-texts';
import { TunerScreen } from './tuner-screen';

const GUITAR = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];

async function openTuner(options: { messages?: typeof ptBR } = {}) {
  const microphone = fakeMicrophone();
  const view = await renderApp(<TunerScreen />, {
    microphone: microphone.source,
    appVisibility: visibleTab,
    ...options,
  });
  return { microphone, view, user: userEvent.setup() };
}

/** O tuner aberto, com o microfone permitido. */
async function listening() {
  const tuner = await openTuner();
  await tuner.microphone.allow();
  return tuner;
}

const reading = () => within(screen.getByRole('region', { name: 'Leitura do afinador' }));
const strings = () => within(screen.getByRole('group', { name: 'Cordas' }));

afterEach(() => vi.unstubAllGlobals());

describe('TunerScreen opening', () => {
  it('asks for the microphone only when opened and says what it is for', async () => {
    const { microphone } = await openTuner();

    expect(screen.getByRole('heading', { level: 1, name: 'Afinador' })).toBeTruthy();
    expect(microphone.start).toHaveBeenCalledTimes(1);
    expect(
      screen.getByText(/O som é analisado no aparelho e nunca é gravado nem enviado/),
    ).toBeTruthy();
    expect(reading().getByText('Abrindo o microfone…')).toBeTruthy();
    expect(
      reading().getByText('Se o navegador perguntar, permita o uso do microfone para esta página.'),
    ).toBeTruthy();
  });

  it('starts with the guitar and its strings, asking for a string', async () => {
    await listening();

    expect((screen.getByLabelText('Instrumento') as HTMLSelectElement).value).toBe('guitar');
    expect(
      strings()
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(GUITAR);
    expect(strings().getByRole('button', { name: 'E2, Mi 2' })).toBeTruthy();
    expect(reading().getByText('Toque uma corda')).toBeTruthy();
  });

  it('offers every instrument of the decision and the chromatic mode', async () => {
    await openTuner();

    const options = within(screen.getByLabelText('Instrumento')).getAllByRole('option');

    expect(options.map((option) => option.textContent)).toEqual([
      'Violão e guitarra',
      'Baixo de 4 cordas',
      'Baixo de 5 cordas',
      'Cavaquinho',
      'Ukulele',
      'Violino',
      'Cromático',
    ]);
  });

  it('stops the microphone when the person leaves the tuner', async () => {
    const { microphone, view } = await listening();

    view.unmount();

    expect(microphone.stop()).toHaveBeenCalledTimes(1);
  });
});

describe('TunerScreen reading a string', () => {
  it('says an A2 at 110 Hz is in tune and marks the string', async () => {
    const { microphone } = await listening();

    await microphone.play(110);

    expect(reading().getByText('A2')).toBeTruthy();
    expect(reading().getByText('0 cents')).toBeTruthy();
    expect(reading().getByText('Afinado')).toBeTruthy();
    expect(strings().getByRole('button', { name: 'A2, Lá 2' }).getAttribute('aria-current')).toBe(
      'true',
    );
  });

  it('asks to tighten an A2 at 108 Hz', async () => {
    const { microphone } = await listening();

    await microphone.play(108);

    expect(reading().getByText('A2')).toBeTruthy();
    expect(reading().getByText('−32 cents')).toBeTruthy();
    expect(reading().getByText('Aperte a corda')).toBeTruthy();
  });

  it('asks to loosen an A2 at 112 Hz', async () => {
    const { microphone } = await listening();

    await microphone.play(112);

    expect(reading().getByText('+31 cents')).toBeTruthy();
    expect(reading().getByText('Afrouxe a corda')).toBeTruthy();
  });

  it('tunes the low string of a four-string bass', async () => {
    const { microphone, user } = await listening();

    await user.selectOptions(screen.getByLabelText('Instrumento'), 'Baixo de 4 cordas');
    await microphone.play(41.2, 1);

    expect(
      strings()
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['E1', 'A1', 'D2', 'G2']);
    expect(reading().getByText('E1')).toBeTruthy();
    expect(reading().getByText('Afinado')).toBeTruthy();
  });

  it('reads any note in the chromatic mode, with no strings', async () => {
    const { microphone, user } = await listening();

    await user.selectOptions(screen.getByLabelText('Instrumento'), 'Cromático');
    expect(reading().getByText('Toque uma nota')).toBeTruthy();
    await microphone.play(108);

    expect(screen.queryByRole('group', { name: 'Cordas' })).toBeNull();
    expect(reading().getByText('A2')).toBeTruthy();
    expect(reading().getByText('Abaixo da nota')).toBeTruthy();
  });

  it('measures against the string the person taps, until it is tapped again', async () => {
    const { microphone, user } = await listening();
    const low = strings().getByRole('button', { name: 'E2, Mi 2' });

    await user.click(low);
    await microphone.play(110);

    expect(low.getAttribute('aria-pressed')).toBe('true');
    // Além da cor, um alfinete marca a corda fixada.
    expect(low.querySelector('svg.lucide-pin')).toBeTruthy();
    expect(reading().getByText('E2')).toBeTruthy();
    expect(reading().getByText('Afrouxe a corda')).toBeTruthy();

    await user.click(low);
    await microphone.play(110);

    expect(low.getAttribute('aria-pressed')).toBe('false');
    expect(low.querySelector('svg')).toBeNull();
    expect(reading().getByText('A2')).toBeTruthy();
  });

  it('forgets the fixed string when the instrument changes', async () => {
    const { microphone, user } = await listening();
    await user.click(strings().getByRole('button', { name: 'E2, Mi 2' }));

    await user.selectOptions(screen.getByLabelText('Instrumento'), 'Baixo de 4 cordas');
    await microphone.play(55, 1);

    expect(
      strings()
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-pressed')),
    ).toEqual(['false', 'false', 'false', 'false']);
    expect(reading().getByText('A1')).toBeTruthy();
  });

  it('measures against the A4 the person chose and keeps it for the next visit', async () => {
    const { microphone, user } = await listening();

    await user.selectOptions(screen.getByLabelText('Lá de referência'), '432 Hz');
    await microphone.play(110);

    // Com Lá 4 em 432 Hz, o Lá 2 é 108 Hz: 110 Hz fica 32 cents acima.
    expect(reading().getByText('+32 cents')).toBeTruthy();
    expect(window.localStorage.getItem('missa-tuner-reference-a4')).toBe('432');
  });

  it('tells a screen reader the note and the action', async () => {
    const { microphone } = await listening();

    await microphone.play(110);

    expect(
      screen.getByText('Lá 2, na nota. Afinado.').closest('[aria-live="polite"]'),
    ).toBeTruthy();
  });

  it('keeps the screen on while it listens', async () => {
    const release = vi.fn().mockResolvedValue(undefined);
    const request = vi.fn().mockResolvedValue({ release });
    vi.stubGlobal('navigator', { wakeLock: { request } });
    const { microphone, view } = await openTuner();
    expect(request).not.toHaveBeenCalled();

    await microphone.allow();
    await waitFor(() => expect(request).toHaveBeenCalledWith('screen'));
    view.unmount();

    await waitFor(() => expect(release).toHaveBeenCalled());
  });
});

describe('TunerScreen when the microphone does not open', () => {
  it('explains a refusal, how to free the site, and asks again on the tap', async () => {
    const { microphone, user } = await openTuner();

    await microphone.refuse('denied');
    const alert = within(screen.getByRole('alert'));

    expect(alert.getByText('Para afinar, permita o uso do microfone.')).toBeTruthy();
    expect(alert.getByText(/libere o microfone para este site/)).toBeTruthy();
    await user.click(alert.getByRole('button', { name: 'Permitir microfone' }));
    expect(microphone.start).toHaveBeenCalledTimes(2);
  });

  it('starts on the tap when the browser waits for one', async () => {
    const { microphone, user } = await openTuner();

    await microphone.refuse('needs-gesture');
    await user.click(screen.getByRole('button', { name: 'Começar a afinar' }));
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

    expect(within(screen.getByRole('alert')).getByText(message)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
    expect(screen.queryByText(/libere o microfone para este site/)).toBeNull();
  });

  it('only explains when the browser cannot use the microphone here', async () => {
    const { microphone } = await openTuner();

    await microphone.refuse('unsupported');

    const alert = within(screen.getByRole('alert'));
    expect(
      alert.getByText('Este aparelho ou navegador não permite usar o microfone aqui.'),
    ).toBeTruthy();
    expect(alert.queryAllByRole('button')).toEqual([]);
  });
});

describe('TunerScreen way back', () => {
  it('goes back home by default', async () => {
    await openTuner();

    expect(screen.getByRole('link', { name: 'Voltar' }).getAttribute('href')).toBe('/');
  });

  it('goes back to the place that opened it, inside the app', async () => {
    setLocation('/tuner', 'back=%2Fplay%2Fe1%3Fitem%3D3');

    await openTuner();

    expect(screen.getByRole('link', { name: 'Voltar' }).getAttribute('href')).toBe(
      '/play/e1?item=3',
    );
  });

  it.each(['//example.com/x', 'https://example.com/x', '/\\example.com'])(
    'never leaves the app through the way back: %s',
    async (back) => {
      setLocation('/tuner', `back=${encodeURIComponent(back)}`);

      await openTuner();

      expect(screen.getByRole('link', { name: 'Voltar' }).getAttribute('href')).toBe('/');
    },
  );
});

describe('TunerScreen in another language', () => {
  it('takes every text from the catalog', async () => {
    const { microphone } = await openTuner({ messages: pseudoMessages(ptBR) });
    await microphone.allow();

    await microphone.play(110);
    await act(async () => undefined);

    // As notas em letras (A2, E2…) e os números não se traduzem.
    const notes = [...GUITAR, 'A2'];
    expect(textsOutsideTheCatalog(screenTexts(), notes)).toEqual([]);
  });
});
