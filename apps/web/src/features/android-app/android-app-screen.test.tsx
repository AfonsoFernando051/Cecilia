import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/render-app';
import { AndroidAppScreen } from './android-app-screen';

const APK =
  'https://github.com/AfonsoFernando051/Cecilia-APKS/releases/download/v1.3.0/cecilia-1.3.0.apk';
const STORE = 'https://play.google.com/store/apps/details?id=br.com.cecilia';

async function show(storeUrl: string, apkUrl: string) {
  vi.stubEnv('NEXT_PUBLIC_GOOGLE_PLAY_URL', storeUrl);
  vi.stubEnv('NEXT_PUBLIC_ANDROID_APK_URL', apkUrl);
  await renderApp(<AndroidAppScreen />);
  await screen.findByRole('heading', { level: 1, name: 'Baixar o app' });
}

const soon = /Em breve o Cecília estará na Google Play/;

describe('AndroidAppScreen (BR80)', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('offers the APK and says the app is coming to Google Play', async () => {
    await show('', APK);

    expect(
      screen.getByRole('link', { name: 'Baixar para Android (APK)' }).getAttribute('href'),
    ).toBe(APK);
    expect(screen.getByText(soon)).toBeTruthy();
    expect(screen.getByText(/não se atualiza sozinho/)).toBeTruthy();
  });

  it('leaves only Google Play once the store page is configured', async () => {
    await show(STORE, APK);

    expect(screen.getByRole('link', { name: 'Google Play' }).getAttribute('href')).toBe(STORE);
    expect(screen.queryByRole('link', { name: /APK/ })).toBeNull();
    expect(screen.queryByText(soon)).toBeNull();
  });

  it('says only that it is coming where there is no file to offer', async () => {
    await show('', '');

    expect(screen.getByText(soon)).toBeTruthy();
    expect(screen.queryByRole('link', { name: /APK|Google Play/ })).toBeNull();
  });
});
