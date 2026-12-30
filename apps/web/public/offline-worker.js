/* global self, caches, fetch, Request, Response, URL */

const offlinePath = '/offline';
// O metrônomo também não depende de conta nem de servidor (BR55).
const metronomePath = '/metronome';
// O afinador não depende de conta nem de servidor: abre sem rede como a entrada (ADR-033).
const tunerPath = '/tuner';
// O processador do microfone serve ao afinador e ao Treino vocal: fica guardado sempre.
const tunerWorkletPath = '/tuner-worklet.js';
// O Treino vocal também não: sem rede, ele abre dentro da entrada, sem página própria guardada.
const vocalPath = '/vocal';
const isVocal = (pathname) => pathname === vocalPath || pathname.startsWith(`${vocalPath}/`);
// A web pode ser construída sem o afinador (`tuner=off`): aí o /tuner não existe e não é guardado.
const tunerOn = new URL(self.location.href).searchParams.get('tuner') !== 'off';
const documentPaths = tunerOn
  ? [offlinePath, metronomePath, tunerPath]
  : [offlinePath, metronomePath];
const staticPrefix = '/_next/static/';
const cachePrefix = 'missa-offline-shell-';
const release = new URL(self.location.href).searchParams.get('release');
const cacheName = cachePrefix + release;

async function fetchDocument(path) {
  const document = await fetch(path, {
    cache: 'reload',
    credentials: 'omit',
    redirect: 'error',
  });
  if (!document.ok || !document.headers.get('content-type')?.startsWith('text/html')) {
    throw new Error(`Shell page unavailable: ${path}`);
  }

  const html = await document.clone().text();
  const assets = Array.from(
    html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g),
    (match) => match[1],
  );
  if (assets.length === 0) throw new Error(`Shell page assets unavailable: ${path}`);
  return { path, document, assets };
}

async function installShell() {
  const pages = await Promise.all(documentPaths.map(fetchDocument));
  const files = new Set(pages.flatMap((page) => page.assets));
  files.add(tunerWorkletPath);

  const cache = await caches.open(cacheName);
  await cache.addAll([...files].map((file) => new Request(file, { credentials: 'omit' })));
  await Promise.all(pages.map((page) => cache.put(page.path, page.document)));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    installShell().catch(async (error) => {
      await caches.delete(cacheName);
      throw error;
    }),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith(cachePrefix) && name !== cacheName)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

async function navigate(request, pathname) {
  try {
    return await fetch(request);
  } catch (error) {
    const cache = await caches.open(cacheName);
    if (isVocal(pathname) && (await cache.match(offlinePath))) {
      const screen = pathname.slice(vocalPath.length + 1);
      return Response.redirect(new URL(`${offlinePath}?vocal=${screen}`, self.location.origin));
    }
    // O afinador e o metrônomo abrem a página deles, com qualquer caminho de volta; o início vai à entrada.
    const kept = documentPaths.includes(pathname) ? pathname : offlinePath;
    const document = await cache.match(kept);
    if (!document) throw error;

    return kept === pathname
      ? document
      : Response.redirect(new URL(offlinePath, self.location.origin));
  }
}

async function loadStatic(request) {
  const cache = await caches.open(cacheName);
  return (await cache.match(request)) ?? fetch(request);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (
    request.mode === 'navigate' &&
    (url.pathname === '/' || isVocal(url.pathname) || documentPaths.includes(url.pathname))
  ) {
    event.respondWith(navigate(request, url.pathname));
  } else if (url.pathname.startsWith(staticPrefix) || url.pathname === tunerWorkletPath) {
    event.respondWith(loadStatic(request));
  }
});

// Os avisos do servidor por Web Push (BR45, ADR-044) chegam a este mesmo worker: a web só tem um.

/** As telas em que nada se perde ao sair: as outras podem ter texto ou repertório não salvo. */
const idlePaths = ['/', '/events', '/calendar', '/songs', '/downloads'];

/** O aviso decifrado pelo navegador; `null` se não tem o formato que o servidor manda. */
function reminderOf(data) {
  try {
    const { title, body, eventId, kind } = data.json();
    // O aviso de contas novas, para quem administra (BR85), não é sobre um evento.
    const texts = kind === 'signup' ? [title, body] : [title, body, eventId, kind];
    return texts.every((text) => typeof text === 'string' && text !== '')
      ? { title, body, eventId, kind }
      : null;
  } catch {
    return null;
  }
}

self.addEventListener('push', (event) => {
  const reminder = reminderOf(event.data);
  // O navegador exige mostrar algo a cada mensagem, mesmo a que este worker não entende.
  const title = reminder?.title ?? 'Cecília';
  const options = {
    body: reminder?.body ?? 'Há um aviso sobre os seus eventos.',
    lang: 'pt-BR',
    icon: '/icon.png',
    // Um aviso novo do mesmo evento e tipo substitui o que ainda está na tela, e avisa de novo.
    // O de contas novas não substitui o anterior: cada um traz outras contas.
    ...(reminder?.eventId && { tag: `${reminder.kind}:${reminder.eventId}`, renotify: true }),
    data: reminder?.kind === 'signup' ? { kind: 'signup' } : { eventId: reminder?.eventId ?? null },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

/** Volta a uma aba do app, sem tirar ninguém do modo músico nem do que escreve; ou abre outra. */
async function openEvent(eventId) {
  // Só o identificador vem do aviso: o endereço é sempre do app.
  const path = eventId ? `/events/${encodeURIComponent(eventId)}` : '/events';
  const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const pathOf = (tab) => new URL(tab.url).pathname;
  const there = tabs.find((tab) => pathOf(tab) === path);
  const free = eventId && tabs.find((tab) => idlePaths.includes(pathOf(tab)));
  const tab = there ?? free;
  if (tab) {
    try {
      await tab.focus();
      // A página navega por dentro do app e confere a sessão e o acesso como sempre.
      if (tab !== there) tab.postMessage({ type: 'open-event', eventId });
      return;
    } catch {
      // O navegador pode não deixar focar a aba: abre outra.
    }
  }
  await self.clients.openWindow(path);
}

/** A área de administração, numa aba que já a mostra ou em outra: nenhuma tela em uso se perde. */
async function openAccounts() {
  const path = '/admin';
  const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const there = tabs.find((tab) => new URL(tab.url).pathname === path);
  try {
    if (there) return await there.focus();
  } catch {
    // O navegador pode não deixar focar a aba: abre outra.
  }
  return self.clients.openWindow(path);
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const { eventId = null, kind = null } = event.notification.data ?? {};
  event.waitUntil(kind === 'signup' ? openAccounts() : openEvent(eventId));
});
