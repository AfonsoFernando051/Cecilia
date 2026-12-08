/**
 * Os adaptadores HTTP dos aplicativos contra a API de verdade: confere o contrato dos dois
 * lados e que web e app usam a mesma identidade.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { clientFixtures, person } from './client-fixtures';
import { startGoogle } from './google-fixtures';
import { startHarness, type Harness } from './harness';
import { resetTokenIn, waitForMail } from './mailbox';

let api: Harness;
const { browser, device } = clientFixtures(() => api);
let google: Awaited<ReturnType<typeof startGoogle>>;

beforeAll(async () => {
  google = await startGoogle();
  api = await startHarness({ google: google.settings });
}, 30_000);

afterAll(async () => {
  await api?.stop();
  await google?.stop();
});

describe('app session against the API', () => {
  it('signs up, survives a restart and ends on sign out', async () => {
    const phone = device();
    const input = person();

    const user = await phone.openApp().signUp(input);
    const first = phone.stored();
    const reopened = phone.openApp();

    await expect(reopened.me()).resolves.toEqual(user);
    expect(phone.stored()).not.toBe(first);

    await reopened.signOut();
    expect(phone.stored()).toBeNull();
    await expect(phone.openApp().me()).resolves.toBeNull();
  });

  it('reports wrong credentials and an e-mail already in use', async () => {
    const input = person();
    await device().openApp().signUp(input);
    const other = device().openApp();

    await expect(
      other.signIn({ email: input.email, password: 'senha-errada' }),
    ).rejects.toMatchObject({ kind: 'unauthorized' });
    await expect(other.signUp(input)).rejects.toMatchObject({ kind: 'conflict' });
  });
});

describe('app session with Google against the API', () => {
  it('survives a restart and ends on sign out, like the others', async () => {
    const phone = device();

    const user = await phone.openApp().signInWithGoogle(await google.idToken());
    const reopened = phone.openApp();
    await expect(reopened.me()).resolves.toEqual(user);
    await reopened.signOut();

    expect(phone.stored()).toBeNull();
    await expect(phone.openApp().me()).resolves.toBeNull();
  });

  it('reports an e-mail already in use with the code of the API', async () => {
    const input = person();
    await device().openApp().signUp(input);

    await expect(
      device()
        .openApp()
        .signInWithGoogle(await google.idToken({ email: input.email })),
    ).rejects.toMatchObject({ kind: 'conflict', message: 'email_in_use' });
  });
});

describe('web session against the API', () => {
  it('signs up, renews an expired access cookie and ends on sign out', async () => {
    const tab = browser();
    const user = await tab.session.signUp(person());
    await expect(tab.session.me()).resolves.toEqual(user);

    const before = tab.jar.get('mm_refresh')?.value;
    // O navegador descarta o cookie de acesso quando ele vence.
    tab.jar.delete('mm_access');

    await expect(tab.session.me()).resolves.toEqual(user);
    expect(tab.jar.get('mm_refresh')?.value).not.toBe(before);

    await tab.session.signOut();
    expect([...tab.jar.keys()]).toEqual([]);
    await expect(tab.session.me()).resolves.toBeNull();
  });
});

describe('one identity for web and app', () => {
  it('signs the same account in on both', async () => {
    const input = person();
    const tab = browser();
    const user = await tab.session.signUp(input);

    const onPhone = await device().openApp().signIn(input);

    expect(onPhone).toEqual(user);
  });

  it('ends both sessions when the password is reset', async () => {
    const input = person();
    const tab = browser();
    const phone = device();
    await tab.session.signUp(input);
    const app = phone.openApp();
    await app.signIn(input);

    await app.requestPasswordReset(input.email);
    const [message] = await waitForMail(api, input.email);
    await tab.session.resetPassword(resetTokenIn(message), 'senha-nova-bem-longa');

    await expect(tab.session.me()).resolves.toBeNull();
    await expect(phone.openApp().me()).resolves.toBeNull();
    expect(phone.stored()).toBeNull();
    await expect(
      phone.openApp().signIn({ email: input.email, password: 'senha-nova-bem-longa' }),
    ).resolves.toMatchObject({ email: input.email });
  });
});

describe('account deletion asked by web and app', () => {
  it.each([
    ['web (cookies)', () => browser().session],
    ['app (token)', () => device().openApp()],
  ])('ends the session that asked, %s', async (_, newSession) => {
    const input = person();
    const session = newSession();
    await session.signUp(input);

    await expect(session.requestAccountDeletion('senha-errada')).rejects.toBeTruthy();
    await expect(session.me()).resolves.toMatchObject({ email: input.email });
    const asked = await session.requestAccountDeletion(input.password);

    expect(Date.parse(asked.purgeAfter)).toBeGreaterThan(Date.now());
    await expect(session.me()).resolves.toBeNull();
  });
});
