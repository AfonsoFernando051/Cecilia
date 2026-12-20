import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGoogleIdentityServices, type GoogleIdentityApi } from './google-identity-services';

const CLIENT_ID = 'web.apps.googleusercontent.com';

function fakeApi() {
  let callback: (response: { credential?: string }) => void = () => undefined;
  const api = {
    initialize: vi.fn((config: { callback: typeof callback }) => {
      callback = config.callback;
    }),
    renderButton: vi.fn(),
  } satisfies GoogleIdentityApi;
  return { api, answer: (credential?: string) => callback({ credential }) };
}

const request = () => ({ onCredential: vi.fn(), onFailure: vi.fn() });
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('Google Identity Services', () => {
  it('draws the button Google itself provides, in Portuguese, for the client ID', async () => {
    const { api } = fakeApi();
    const web = createGoogleIdentityServices(CLIENT_ID, { load: async () => api });
    const host = document.createElement('div');

    web.renderButton(host, request());
    await settle();

    expect(api.initialize).toHaveBeenCalledWith(
      expect.objectContaining({ client_id: CLIENT_ID, callback: expect.any(Function) }),
    );
    expect(api.renderButton).toHaveBeenCalledWith(
      host,
      expect.objectContaining({
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        locale: 'pt-BR',
      }),
    );
  });

  it('says "sign up with Google" on the sign up screen, when Google does not show the account', async () => {
    const { api } = fakeApi();
    const web = createGoogleIdentityServices(CLIENT_ID, { load: async () => api });

    web.renderButton(document.createElement('div'), { ...request(), purpose: 'sign-up' });
    await settle();

    expect(api.renderButton).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ text: 'signup_with' }),
    );
  });

  it('hands the token over, and ignores an answer without one', async () => {
    const { api, answer } = fakeApi();
    const web = createGoogleIdentityServices(CLIENT_ID, { load: async () => api });
    const asked = request();
    web.renderButton(document.createElement('div'), asked);
    await settle();

    answer(undefined);
    answer('');
    expect(asked.onCredential).not.toHaveBeenCalled();
    answer('token-do-google');

    expect(asked.onCredential).toHaveBeenCalledWith('token-do-google');
  });

  it('does not draw the button for a screen that was left before Google loaded', async () => {
    const { api } = fakeApi();
    const web = createGoogleIdentityServices(CLIENT_ID, { load: async () => api });

    web.renderButton(document.createElement('div'), request())();
    await settle();

    expect(api.renderButton).not.toHaveBeenCalled();
  });

  it('ignores an answer that arrives after the screen was left', async () => {
    const { api, answer } = fakeApi();
    const web = createGoogleIdentityServices(CLIENT_ID, { load: async () => api });
    const asked = request();
    const remove = web.renderButton(document.createElement('div'), asked);
    await settle();

    remove();
    answer('token-tardio');

    expect(asked.onCredential).not.toHaveBeenCalled();
  });

  it('empties the place of the button when the screen is left', async () => {
    const { api } = fakeApi();
    const web = createGoogleIdentityServices(CLIENT_ID, { load: async () => api });
    const host = document.createElement('div');
    const remove = web.renderButton(host, request());
    await settle();
    host.innerHTML = '<iframe></iframe>';

    remove();

    expect(host.childElementCount).toBe(0);
  });

  it('says so when Google cannot be loaded, as without a connection', async () => {
    const web = createGoogleIdentityServices(CLIENT_ID, {
      load: async () => {
        throw new Error('offline');
      },
    });
    const asked = request();

    web.renderButton(document.createElement('div'), asked);
    await settle();

    expect(asked.onFailure).toHaveBeenCalled();
  });
});

describe('loading the Google script', () => {
  afterEach(() => {
    document.head.querySelectorAll('script[data-google]').forEach((script) => script.remove());
    Reflect.deleteProperty(window, 'google');
  });

  const scripts = () =>
    document.head.querySelectorAll('script[src^="https://accounts.google.com/"]');

  it('adds the script of Google once, however many buttons ask for it', async () => {
    const web = createGoogleIdentityServices(CLIENT_ID);
    web.renderButton(document.createElement('div'), request());
    web.renderButton(document.createElement('div'), request());

    expect(scripts()).toHaveLength(1);
    expect(scripts()[0]?.getAttribute('src')).toBe('https://accounts.google.com/gsi/client');
  });

  it('uses what the script defines once it loads', async () => {
    const { api } = fakeApi();
    const web = createGoogleIdentityServices(CLIENT_ID);
    web.renderButton(document.createElement('div'), request());

    Object.assign(window, { google: { accounts: { id: api } } });
    scripts()[0]?.dispatchEvent(new Event('load'));
    await settle();

    expect(api.renderButton).toHaveBeenCalled();
  });

  it('reports a script that fails to load, and tries again for the next screen', async () => {
    const web = createGoogleIdentityServices(CLIENT_ID);
    const first = request();
    web.renderButton(document.createElement('div'), first);

    scripts()[0]?.dispatchEvent(new Event('error'));
    await settle();
    expect(first.onFailure).toHaveBeenCalled();

    web.renderButton(document.createElement('div'), request());
    expect(scripts()).toHaveLength(1);
  });
});
