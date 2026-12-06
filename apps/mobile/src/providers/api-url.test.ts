import { readApiUrl } from './api-url';

describe('readApiUrl', () => {
  it('accepts the address of the API, without the trailing slash', () => {
    expect(readApiUrl('http://192.168.0.10:3001/api/v1/', { release: false })).toBe(
      'http://192.168.0.10:3001/api/v1',
    );
  });

  it.each([undefined, '', 'api.exemplo.invalid', 'ftp://api.exemplo.invalid'])(
    'refuses %j, naming the variable',
    (value) => {
      expect(() => readApiUrl(value, { release: false })).toThrow('EXPO_PUBLIC_API_URL');
    },
  );

  it('requires HTTPS in a release build', () => {
    expect(() => readApiUrl('http://api.exemplo.invalid/api/v1', { release: true })).toThrow(
      'HTTPS',
    );
    expect(readApiUrl('https://api.exemplo.invalid/api/v1', { release: true })).toBe(
      'https://api.exemplo.invalid/api/v1',
    );
  });
});
