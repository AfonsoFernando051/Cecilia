import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSetlistNavigation, type SetlistOpening } from './use-setlist-navigation';

const named = (momentName: string | null) => ({ moment: null, momentName });
const retreat = [
  named('Animação'),
  named('Animação'),
  named('Palestra'),
  named('Envio'),
  named('Envio'),
];
const free = [named(null), named(null), named(null)];

const start = (items: typeof retreat, opening: Partial<SetlistOpening> = {}) =>
  renderHook(() => useSetlistNavigation(items, { position: 1, momentOnly: false, ...opening }))
    .result;

describe('useSetlistNavigation', () => {
  describe('through the whole setlist', () => {
    it('starts at the requested song and stays within the edges', () => {
      const result = start(free, { position: 2 });
      expect(result.current.index).toBe(1);

      act(() => result.current.next());
      act(() => result.current.next());
      expect(result.current).toMatchObject({ index: 2, isLast: true, nextMoment: null });

      act(() => result.current.move(-1));
      act(() => result.current.previous());
      act(() => result.current.previous());
      expect(result.current).toMatchObject({ index: 0, isFirst: true });
    });

    it('clamps an out of range starting song', () => {
      expect(start(free, { position: 99 }).current.index).toBe(2);
      expect(start([], {}).current.index).toBe(0);
    });

    it('goes from one moment to the other without stopping', () => {
      const result = start(retreat, { position: 2 });

      act(() => result.current.next());

      expect(result.current).toMatchObject({ index: 2, position: 3, total: 5, momentIndex: 1 });
    });
  });

  describe('only in a moment', () => {
    it('counts the songs of the moment and stays in it with the keys or a pedal', () => {
      const result = start(retreat, { position: 1, momentOnly: true });
      expect(result.current).toMatchObject({ position: 1, total: 2, isFirst: true });

      act(() => result.current.move(1));
      act(() => result.current.move(1));

      expect(result.current).toMatchObject({ index: 1, position: 2, total: 2, isLast: false });
      expect(result.current.nextMoment?.momentName).toBe('Palestra');
    });

    it('goes to the next moment only by its button, and keeps playing only that one', () => {
      const result = start(retreat, { position: 2, momentOnly: true });

      act(() => result.current.next());

      expect(result.current).toMatchObject({
        index: 2,
        position: 1,
        total: 1,
        isFirst: true,
        momentOnly: true,
      });
    });

    it('ends at the last moment', () => {
      const result = start(retreat, { position: 5, momentOnly: true });

      expect(result.current).toMatchObject({ isLast: true, nextMoment: null });
      act(() => result.current.next());
      expect(result.current.index).toBe(4);
    });

    it('is the whole setlist when there are no moments to choose from', () => {
      expect(start(free, { momentOnly: true }).current).toMatchObject({
        momentOnly: false,
        total: 3,
      });
    });
  });

  describe('choosing what to play', () => {
    it('opens another moment at its first song', () => {
      const result = start(retreat);

      act(() => result.current.playMoment(2));

      expect(result.current).toMatchObject({ index: 3, position: 1, total: 2, momentOnly: true });
    });

    it('keeps the song when the choice still has it', () => {
      const result = start(retreat, { position: 2 });

      act(() => result.current.playMoment(0));
      expect(result.current).toMatchObject({ index: 1, position: 2, total: 2 });

      act(() => result.current.playAll());
      expect(result.current).toMatchObject({ index: 1, position: 2, total: 5, momentOnly: false });
    });

    it('jumps to a song without changing what is being played', () => {
      const result = start(retreat, { momentOnly: true });

      act(() => result.current.goTo(1));

      expect(result.current).toMatchObject({ index: 1, total: 2, momentOnly: true });
    });
  });
});
