import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { readWarmupSettings, writeWarmupSettings } from '../../providers/warmup-storage';
import { fakeMicrophone, visibleTab } from '../../test/fake-microphone';
import { renderApp } from '../../test/render-app';
import { SpanScreen } from './span-screen';
import { WarmupPlayer } from './warmup-player';
import { WarmupScreen } from './warmup-screen';

const LA_2 = 110;
const MI_4 = 329.63;
const field = (name: string) => screen.getByLabelText(name) as HTMLSelectElement;

describe('SpanScreen', () => {
  beforeEach(() => {
    localStorage.clear();
    writeWarmupSettings({ span: null, progress: {}, voice: 'medium' });
  });

  it('measures the lowest and the highest held notes, and keeps them when the person agrees', async () => {
    const user = userEvent.setup();
    const microphone = fakeMicrophone();
    await renderApp(<SpanScreen />, {
      microphone: microphone.source,
      appVisibility: visibleTab,
    });
    expect(microphone.start).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Medir com o microfone' }));
    await microphone.allow();
    expect(screen.getByRole('button', { name: 'Esta é a mais grave' })).toHaveProperty(
      'disabled',
      true,
    );
    await microphone.play(LA_2, 1);
    expect(screen.getByText('Mais grave até agora:', { exact: false }).textContent).toContain(
      'Lá 2',
    );
    await user.click(screen.getByRole('button', { name: 'Esta é a mais grave' }));
    await microphone.play(MI_4, 1);
    await user.click(screen.getByRole('button', { name: 'Esta é a mais aguda' }));

    expect(microphone.stop()).toHaveBeenCalledTimes(1);
    expect(field('Nota mais grave').value).toBe('45');
    expect(field('Nota mais aguda').value).toBe('64');
    expect(readWarmupSettings().span).toBeNull();
    expect(screen.getByText(/Medimos Lá 2 a Mi 4. Ainda falta guardar/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Medir de novo' })).toBeTruthy();
    expect(screen.getByText(/fica entre a de baixo e a de barítono/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Usar esta extensão' }));

    expect(readWarmupSettings().span).toEqual({ lowest: 45, highest: 64 });
    expect(screen.getByRole('status').textContent).toMatch(/cabem na sua voz/);
  });

  it('offers the notes by hand to who refused the microphone', async () => {
    const user = userEvent.setup();
    const microphone = fakeMicrophone();
    await renderApp(<SpanScreen />, { microphone: microphone.source, appVisibility: visibleTab });
    await user.click(screen.getByRole('button', { name: 'Medir com o microfone' }));
    await microphone.refuse('denied');
    expect(screen.getByRole('alert').textContent).toMatch(/informar as notas abaixo/);

    await user.selectOptions(field('Nota mais grave'), 'Lá 2');
    await user.click(screen.getByRole('button', { name: 'Usar esta extensão' }));

    expect(readWarmupSettings().span?.lowest).toBe(45);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('takes the notes by hand, and explains a span that does not work', async () => {
    const user = userEvent.setup();
    await renderApp(<SpanScreen />);

    await user.selectOptions(field('Nota mais grave'), 'Dó 4');
    await user.selectOptions(field('Nota mais aguda'), 'Sol 4');
    expect(screen.getByRole('alert').textContent).toMatch(/ao menos uma oitava/);
    expect(screen.getByRole('button', { name: 'Usar esta extensão' })).toHaveProperty(
      'disabled',
      true,
    );

    await user.selectOptions(field('Nota mais aguda'), 'Mi 5');
    await user.click(screen.getByRole('button', { name: 'Usar esta extensão' }));
    expect(readWarmupSettings().span).toEqual({ lowest: 60, highest: 76 });
  });

  it('says which voice the kept span resembles, always as a hint', async () => {
    writeWarmupSettings({ span: { lowest: 48, highest: 72 } });
    await renderApp(<SpanScreen />);

    expect(screen.getByText(/Sua região lembra a de tenor\./).textContent).toMatch(
      /É só uma dica: o timbre/,
    );
  });

  it('does not name a voice before the person has a span', async () => {
    await renderApp(<SpanScreen />);
    expect(screen.queryByText(/Sua região/)).toBeNull();
  });

  it('goes back to low, medium or high', async () => {
    const user = userEvent.setup();
    writeWarmupSettings({ span: { lowest: 45, highest: 64 } });
    await renderApp(<SpanScreen />);

    await user.click(screen.getByRole('button', { name: 'Voltar para grave, média ou aguda' }));

    expect(readWarmupSettings().span).toBeNull();
  });

  it('takes the place of the voice choice in the exercises, and shows in the list', async () => {
    writeWarmupSettings({ span: { lowest: 45, highest: 64 } });
    const { unmount } = await renderApp(<WarmupPlayer id="scales" />);
    expect(screen.queryByRole('radio', { name: 'Grave' })).toBeNull();
    expect(screen.getByText('Lá 2 a Mi 4')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Lento' })).toBeTruthy();
    unmount();

    await renderApp(<WarmupScreen />);
    expect(screen.getByRole('link', { name: /Minha extensão/ }).textContent).toContain(
      'Lá 2 a Mi 4',
    );
  });
});
