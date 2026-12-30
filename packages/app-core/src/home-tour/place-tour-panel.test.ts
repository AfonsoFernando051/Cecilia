import { describe, expect, it } from 'vitest';
import { placeTourPanel, TOUR_PANEL_GAP as GAP } from './place-tour-panel';

const none = { top: 0, right: 0, bottom: 0, left: 0 };
const phone = { width: 390, height: 844 };
const shortcut = { x: 12, y: 60, width: 180, height: 90 };
const place = (over: Partial<Parameters<typeof placeTourPanel>[0]> = {}) =>
  placeTourPanel({ screen: phone, insets: none, target: shortcut, targetEnd: 150, ...over });

describe('placeTourPanel', () => {
  it('stays at the foot of the phone, whatever the control', () => {
    const right = { ...shortcut, x: 198 };

    expect(place()).toEqual({
      side: 'foot',
      left: GAP,
      width: 358,
      bottom: GAP,
      maxHeight: 844 - 150 - GAP * 2,
    });
    expect(place({ target: right })).toEqual(place());
    expect(place({ target: null, targetEnd: 0 })).toMatchObject({ left: GAP, bottom: GAP });
  });

  it('is no wider than comfortable to read, and centered, on a tablet', () => {
    expect(place({ screen: { width: 800, height: 1280 } })).toMatchObject({
      left: 200,
      width: 400,
    });
  });

  it('keeps clear of the system bars and of the navigation', () => {
    const placed = place({
      insets: { top: 50, right: 0, bottom: 72, left: 0 },
      target: null,
      targetEnd: 0,
    });

    expect(placed).toMatchObject({ bottom: 72 + GAP, maxHeight: 844 - 50 - 72 - GAP * 2 });
  });

  describe('on a phone lying down', () => {
    const screen = { width: 800, height: 360 };

    it('goes beside the control, on the side with more room', () => {
      expect(place({ screen })).toEqual({
        side: 'beside',
        left: 192 + GAP,
        width: 400,
        maxHeight: 360 - GAP * 2,
      });
      expect(place({ screen, target: { ...shortcut, x: 500 } })).toMatchObject({
        side: 'beside',
        left: 500 - GAP - 400,
      });
    });

    it('gets narrower to fit there, keeping clear of the camera', () => {
      const insets = { ...none, left: 40, right: 40 };

      expect(
        place({
          screen: { width: 667, height: 375 },
          insets,
          target: { ...shortcut, x: 60, width: 250 },
        }),
      ).toMatchObject({ side: 'beside', left: 310 + GAP, width: 667 - 40 - 310 - GAP * 2 });
    });

    it('covers the end of a control that takes the whole width, and leaves its start in sight', () => {
      const target = { x: 78, y: 82, width: 692, height: 80 };

      expect(place({ screen, target, targetEnd: 162 })).toMatchObject({
        side: 'beside',
        left: 800 - GAP - 400,
        width: 400,
      });
    });

    it('stays at the foot when it would hide the control', () => {
      const small = { width: 480, height: 320 };
      const target = { x: 16, y: 20, width: 448, height: 60 };

      expect(place({ screen: small, target, targetEnd: 80 })).toMatchObject({
        side: 'foot',
        maxHeight: 320 - 80 - GAP * 2,
      });
    });
  });

  it('needs more height for larger letters before it goes to the foot', () => {
    const screen = { width: 800, height: 460 };

    expect(place({ screen }).side).toBe('foot');
    expect(place({ screen, textScale: 1.5 }).side).toBe('beside');
  });

  it('goes beside the sidebar on a computer, even with room below', () => {
    const screen = { width: 1280, height: 900 };
    const item = { x: 8, y: 300, width: 255, height: 52 };

    expect(place({ screen, target: item, targetEnd: 352, preferBeside: true })).toMatchObject({
      side: 'beside',
      left: 263 + GAP,
      width: 400,
    });
  });
});
