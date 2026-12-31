import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AboutPage } from './about-page';

describe('AboutPage (public presentation)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  const google = 'https://play.google.com/store/apps/details?id=br.com.cecilia';
  const apple = 'https://apps.apple.com/br/app/cecilia/id123456789';
  it.each([
    ['', '', false, false],
    [google, '', true, false],
    ['', apple, false, true],
    [google, apple, true, true],
    [google + 'fake', 'https://apps.apple.com.invalid/br/app/id123', false, false],
  ] as const)(
    'keeps web access and shows only configured stores (%s, %s)',
    (playUrl, appleUrl, hasPlay, hasApple) => {
      vi.stubEnv('NEXT_PUBLIC_GOOGLE_PLAY_URL', playUrl);
      vi.stubEnv('NEXT_PUBLIC_APP_STORE_URL', appleUrl);
      render(<AboutPage />);
      const access = within(screen.getByRole('region', { name: 'Acesse o Cecília' }));
      expect(access.getByRole('link', { name: 'Entrar pelo navegador' }).getAttribute('href')).toBe(
        '/sign-in',
      );
      expect(access.getByRole('link', { name: 'Criar conta' }).getAttribute('href')).toBe(
        '/sign-up',
      );
      expect(access.queryByRole('link', { name: 'Google Play' })?.getAttribute('href')).toBe(
        hasPlay ? google : undefined,
      );
      expect(access.queryByRole('link', { name: 'App Store' })?.getAttribute('href')).toBe(
        hasApple ? apple : undefined,
      );
    },
  );
  const apk =
    'https://github.com/AfonsoFernando051/Cecilia-APKS/releases/download/v1.3.0/cecilia-1.3.0.apk';
  const showAccess = (playUrl: string, apkUrl: string) => {
    vi.stubEnv('NEXT_PUBLIC_GOOGLE_PLAY_URL', playUrl);
    vi.stubEnv('NEXT_PUBLIC_ANDROID_APK_URL', apkUrl);
    render(<AboutPage />);
    return within(screen.getByRole('region', { name: 'Acesse o Cecília' }));
  };
  it('says the Android app is coming to Google Play while there is no store page', () => {
    const access = showAccess('', '');
    expect(access.getByText('Em breve na Google Play.')).toBeTruthy();
    expect(access.queryByRole('link', { name: /APK/ })).toBeNull();
  });
  it('offers the APK, with how to install it, until the app is on Google Play', () => {
    const access = showAccess('', apk);
    expect(
      access.getByRole('link', { name: 'Baixar para Android (APK)' }).getAttribute('href'),
    ).toBe(apk);
    expect(access.getByText(/não se atualiza sozinho/)).toBeTruthy();
    expect(access.getByText('Em breve na Google Play.')).toBeTruthy();
  });
  it('offers the newest APK from the fixed address of the releases', () => {
    const newest =
      'https://github.com/AfonsoFernando051/Cecilia-APKS/releases/latest/download/cecilia.apk';
    const access = showAccess('', newest);
    expect(
      access.getByRole('link', { name: 'Baixar para Android (APK)' }).getAttribute('href'),
    ).toBe(newest);
  });
  it('leaves only Google Play once the store page is configured', () => {
    const access = showAccess(google, apk);
    expect(access.getByRole('link', { name: 'Google Play' })).toBeTruthy();
    expect(access.queryByRole('link', { name: /APK/ })).toBeNull();
    expect(access.queryByText('Em breve na Google Play.')).toBeNull();
  });
  it.each([
    'http://github.com/AfonsoFernando051/Cecilia-APKS/releases/download/v1.3.0/cecilia.apk',
    'https://github.com/AfonsoFernando051/Cecilia/releases/download/v1.3.0/cecilia.apk',
    'https://github.com/someone/Cecilia-APKS/releases/download/v1.3.0/cecilia.apk',
    'https://github.com/AfonsoFernando051/Cecilia-APKS/releases/download/v1.3.0/cecilia.exe',
    'https://github.com/AfonsoFernando051/Cecilia-APKS/releases/download/../x/cecilia.apk',
    'https://github.com/someone/Cecilia-APKS/releases/latest/download/cecilia.apk',
    'https://github.com/AfonsoFernando051/Cecilia-APKS/releases/latest/download/cecilia.exe',
  ])('ignores an APK outside the releases of the project (%s)', (url) => {
    expect(showAccess('', url).queryByRole('link', { name: /APK/ })).toBeNull();
  });
  it('links to the official Instagram and Facebook', () => {
    render(<AboutPage />);
    const follow = within(screen.getByRole('region', { name: 'Acompanhe o Cecília' }));
    for (const [name, url] of [
      ['Instagram', 'https://www.instagram.com/appceciliaofc/'],
      ['Facebook', 'https://www.facebook.com/profile.php?id=61598331233967'],
    ] as const) {
      const link = follow.getByRole('link', { name });
      expect(link.getAttribute('href')).toBe(url);
      expect(link.getAttribute('rel')).toContain('noopener');
      expect(link.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    }
  });
  it('links to four public tutorials with ordered steps and the actual controls', () => {
    render(<AboutPage />);
    const help = screen.getByRole('region', { name: 'Ajuda do Cecília' });
    expect(screen.getByRole('link', { name: 'Ver tutoriais' }).getAttribute('href')).toBe('#ajuda');
    expect(help.id).toBe('ajuda');
    const guides = Array.from(help.querySelectorAll('details'));
    expect(guides).toHaveLength(4);
    const controls = [
      'Publicar repertório',
      'Tom para leitura',
      'Gerar convite',
      'Rolar automaticamente',
    ];
    guides.forEach((guide, index) => {
      expect(guide.querySelector('ol')?.children.length).toBeGreaterThanOrEqual(3);
      expect(guide.textContent).toContain(controls[index]);
    });
  });

  it('omits the tuner when the route is disabled', () => {
    vi.stubEnv('NEXT_PUBLIC_TUNER', 'off');
    render(<AboutPage />);
    expect(screen.queryByRole('link', { name: 'Experimentar o afinador' })).toBeNull();
  });
  it('says what the app is and leads to a new account or to the sign-in', () => {
    render(<AboutPage />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'O repertório da missa, no tom certo' }),
    ).toBeTruthy();
    const [create] = screen.getAllByRole('link', { name: 'Criar conta' });
    expect(create?.getAttribute('href')).toBe('/sign-up');
    expect(screen.getByRole('link', { name: 'Já tenho conta' }).getAttribute('href')).toBe(
      '/sign-in',
    );
  });

  it('leads to the song lists, which need no account', () => {
    render(<AboutPage />);

    expect(screen.getByRole('link', { name: 'Ver os cantos' }).getAttribute('href')).toBe(
      '/musicas',
    );
  });

  it('shows what the app does, each feature under its own heading', () => {
    render(<AboutPage />);

    const features = screen.getByRole('region', { name: 'O que o Cecília faz' });
    expect(within(features).getAllByRole('heading', { level: 3 })).toHaveLength(6);
    expect(
      within(features).getByRole('heading', { name: 'O repertório de cada celebração' }),
    ).toBeTruthy();
  });

  it('answers about the price without promising it for ever, and tells an account is needed (RF05)', () => {
    render(<AboutPage />);

    const text = screen.getByRole('region', { name: 'Perguntas frequentes' }).textContent ?? '';
    expect(text).toMatch(/Hoje.*não há cobrança/);
    expect(text).not.toMatch(/para sempre/);
    expect(text).toMatch(/Preciso de uma conta\?Sim/);
  });

  it('lets visitors jump to the walkthrough and try the public tuner without signing up', () => {
    render(<AboutPage />);

    const jump = screen.getByRole('link', { name: 'Ver como funciona' });
    expect(document.querySelector(jump.getAttribute('href') ?? '')?.textContent).toContain(
      'Crie o evento',
    );
    expect(screen.getByRole('link', { name: 'Experimentar o afinador' }).getAttribute('href')).toBe(
      '/tuner',
    );
    expect(screen.getByRole('heading', { name: 'Toco sozinho' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Coordeno um ministério' })).toBeTruthy();
  });

  it('shows the web preview on both devices and identifies demo data', () => {
    render(<AboutPage />);
    const preview = screen.getByRole('figure');
    for (const device of ['computador', 'celular']) {
      const image = within(preview).getByRole('img', { name: new RegExp(device) });
      expect(image.getAttribute('src')).toBe(`/brand/cecilia-${device}.png`);
    }
    expect(preview.textContent).toContain('dados de demonstração');
  });

  it('changes both previews independently of the visitor preferences', () => {
    render(<AboutPage />);
    const preview = within(screen.getByRole('figure'));
    fireEvent.change(preview.getByRole('combobox', { name: 'Cores' }), {
      target: { value: 'green' },
    });
    fireEvent.click(preview.getByRole('button', { name: 'Escuro' }));
    for (const device of ['computador', 'celular']) {
      expect(preview.getByRole('img', { name: new RegExp(device) }).getAttribute('src')).toBe(
        `/brand/cecilia-${device}-green-dark.png`,
      );
    }
  });

  it('shows the events, musician mode and metronome screens', () => {
    render(<AboutPage />);
    const gallery = within(screen.getByRole('region', { name: 'Do ensaio à celebração' }));
    for (const name of [/Eventos/, /Modo músico/, /Metrônomo/]) {
      expect(gallery.getByRole('img', { name })).toBeTruthy();
    }
  });

  it('provides an on-demand video with a readable alternative', () => {
    render(<AboutPage />);
    const demo = within(screen.getByRole('region', { name: 'Veja o Cecília em ação' }));
    const player = demo.getByLabelText('Demonstração do Cecília');
    expect(player).toBeInstanceOf(HTMLVideoElement);
    expect(player.hasAttribute('controls')).toBe(true);
    expect(player.hasAttribute('autoplay')).toBe(false);
    expect(player.getAttribute('preload')).toBe('none');
    expect(player.getAttribute('poster')).toBe('/brand/cecilia-demo.webp');
    expect(demo.getByText('Ler a descrição do vídeo')).toBeTruthy();
  });

  it('offers the legal pages', () => {
    render(<AboutPage />);

    expect(screen.getByRole('link', { name: 'Privacidade' })).toBeTruthy();
  });
});

describe('public recommendation', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  const url = 'https://appcecilia.com.br/about';
  it('copies only the public URL when native sharing is absent', async () => {
    const writeText = vi.fn();
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    render(<AboutPage />);
    expect(screen.queryByRole('button', { name: 'Compartilhar Cecília' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Copiar link do Cecília' }));
    expect(await screen.findByText('Link do Cecília copiado.')).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith(url);
    fireEvent.click(screen.getByRole('button', { name: 'Copiar mensagem' }));
    expect(await screen.findByText('Mensagem copiada.')).toBeTruthy();
    expect(writeText).toHaveBeenLastCalledWith(expect.stringMatching(/^Conheça o Cecília/));
    expect(writeText).toHaveBeenLastCalledWith(expect.stringContaining(url));
  });
  it('shares only the public page and allows cancellation', async () => {
    const share = vi.fn().mockRejectedValue(new DOMException('', 'AbortError'));
    vi.stubGlobal('navigator', { share });
    render(<AboutPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Compartilhar Cecília' }));
    expect(share).toHaveBeenCalledWith({
      url,
      title: 'Cecília',
      text: expect.stringContaining('Conheça o Cecília'),
    });
    expect(screen.queryByText(/Não foi possível compartilhar/)).toBeNull();
  });
  it('offers a manual fallback on failure', async () => {
    vi.stubGlobal('navigator', { share: vi.fn().mockRejectedValue(new Error()) });
    render(<AboutPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Compartilhar Cecília' }));
    expect(await screen.findByText(/Não foi possível compartilhar/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Copiar link do Cecília' }));
    expect(await screen.findByText(/Não foi possível copiar/)).toBeTruthy();
    expect(screen.getByText(url)).toBeTruthy();
  });
});

it('links to public guides for planning, rehearsal and transposition', () => {
  render(<AboutPage />);
  const guides = within(screen.getByRole('navigation', { name: 'Guias para músicos' }));
  expect(guides.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
    '/guias/repertorio-para-missa',
    '/guias/ensaio-ministerio-de-musica',
    '/guias/transpor-cifra',
  ]);
});

it('leads to the whole manual from the help', () => {
  render(<AboutPage />);

  const help = within(screen.getByRole('region', { name: 'Ajuda do Cecília' }));
  expect(help.getByRole('link', { name: 'Ver o manual completo' }).getAttribute('href')).toBe(
    '/manual',
  );
});
