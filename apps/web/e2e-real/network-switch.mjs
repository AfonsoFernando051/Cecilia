/**
 * Repasse entre o navegador e o servidor web, onde o teste provoca as falhas. Fazê-las aqui
 * vale para qualquer navegador e para o service worker: o `setOffline` e o `page.route` do
 * Playwright não o alcançam fora do Chromium.
 *
 * No controle: `/down` derruba tudo; `/tamper-manifest` adultera o pacote baixado, e
 * `/tampered` conta quantos saíram assim; `/forbid-manifest` recusa o pacote com 403, como
 * para quem perdeu o acesso; `/up` volta ao normal. Só a API cai para o
 * navegador que levar o cookie `e2e_api_cut`, sem atingir os outros.
 */
import { Buffer } from 'node:buffer';
import { createServer, request as forward } from 'node:http';
import process from 'node:process';

const [listenPort, targetPort, controlPort] = process.argv.slice(2).map(Number);
const MANIFEST = '/offline-manifest';

const open = new Set();
let fault = 'up';
let tampered = 0;

/** Acrescenta uma linha a cada música, o que desfaz o SHA-256 prometido no manifesto. */
function tamper(body) {
  const bundle = JSON.parse(body);
  for (const versionId of Object.keys(bundle.payloads)) bundle.payloads[versionId] += '\n{c: x}';
  tampered += 1;
  return JSON.stringify(bundle);
}

function relay(incoming, outgoing) {
  const { method, url, headers, socket } = incoming;
  const apiCut = url.startsWith('/api/') && headers.cookie?.includes('e2e_api_cut=1');
  if (fault === 'down' || apiCut) return socket.destroy();
  const manifest = url.split('?')[0]?.endsWith(MANIFEST);
  if (fault === 'forbid-manifest' && manifest) {
    outgoing.writeHead(403, { 'content-type': 'application/json' });
    return outgoing.end('{}');
  }
  const altering = fault === 'tamper-manifest' && manifest;
  // Sem compressão, para o corpo adulterado poder ser lido.
  const sent = altering ? { ...headers, 'accept-encoding': 'identity' } : headers;
  const upstream = forward(
    { host: 'localhost', port: targetPort, method, path: url, headers: sent },
    (answer) => {
      if (!altering || answer.statusCode !== 200) {
        outgoing.writeHead(answer.statusCode, answer.headers);
        return answer.pipe(outgoing);
      }
      const chunks = [];
      answer.on('data', (chunk) => chunks.push(chunk));
      answer.on('end', () => {
        const body = tamper(Buffer.concat(chunks).toString());
        const received = { ...answer.headers };
        delete received['transfer-encoding'];
        outgoing.writeHead(200, { ...received, 'content-length': Buffer.byteLength(body) });
        outgoing.end(body);
      });
    },
  );
  upstream.on('error', () => socket.destroy());
  incoming.pipe(upstream);
}

createServer(relay)
  .on('connection', (socket) => {
    if (fault === 'down') return socket.destroy();
    open.add(socket);
    socket.on('close', () => open.delete(socket));
  })
  .listen(listenPort);

createServer((request, response) => {
  const asked = request.url.slice(1);
  if (asked === 'tampered') return response.end(String(tampered));
  fault = asked;
  tampered = 0;
  // Conexões já abertas também caem, ou o navegador as reaproveitaria.
  if (fault === 'down') for (const socket of open) socket.destroy();
  response.end('ok');
}).listen(controlPort, '127.0.0.1');
