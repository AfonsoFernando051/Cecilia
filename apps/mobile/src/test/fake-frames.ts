import type { FrameScheduler } from '@missa/app-core';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { ScrollView } from 'react-native';

/** Quadros da tela que o teste avança à mão. */
export function fakeFrames() {
  let queue: { id: number; callback: (time: number) => void }[] = [];
  let sequence = 0;
  let now = 0;
  const frames: FrameScheduler = {
    request(callback) {
      sequence += 1;
      queue.push({ id: sequence, callback });
      return sequence;
    },
    cancel(handle) {
      queue = queue.filter((frame) => frame.id !== handle);
    },
  };
  /** Avança `count` quadros de um sexagésimo de segundo. */
  const advance = async (count: number) => {
    for (let i = 0; i < count; i += 1) {
      now += 1000 / 60;
      const due = queue;
      queue = [];
      await act(async () => due.forEach((frame) => frame.callback(now)));
    }
  };
  return { frames, advance };
}

/**
 * Mede a área da cifra (o Jest não tem layout) e devolve até onde o app a rolou, pelo
 * `scrollTo` que o mock da `ScrollView` registra.
 */
export async function measureSheet({ height = 600, content = 5000 } = {}) {
  // O mock da `ScrollView` guarda o `scrollTo` no protótipo: um registro para todas.
  const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo');
  scrollTo.mockClear();
  const sheet = screen.getByTestId('sheet');
  await act(async () => {
    fireEvent(sheet, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 360, height } } });
    fireEvent(sheet, 'contentSizeChange', 360, content);
  });
  const scrolled = () => {
    const last = scrollTo.mock.calls.at(-1)?.[0];
    return typeof last === 'object' && last !== null && 'y' in last ? Number(last.y) : 0;
  };
  return { sheet, scrolled };
}
