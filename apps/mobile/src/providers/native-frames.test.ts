import { nativeFrames } from './native-frames';

describe('nativeFrames', () => {
  afterEach(() => jest.restoreAllMocks());

  it('asks React Native for the next frame and cancels it', () => {
    const request = jest.spyOn(globalThis, 'requestAnimationFrame').mockReturnValue(7);
    const cancel = jest
      .spyOn(globalThis, 'cancelAnimationFrame')
      .mockImplementation(() => undefined);
    const callback = jest.fn();

    expect(nativeFrames.request(callback)).toBe(7);
    nativeFrames.cancel(7);

    expect(request).toHaveBeenCalledWith(callback);
    expect(cancel).toHaveBeenCalledWith(7);
  });
});
