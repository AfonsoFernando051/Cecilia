/**
 * Repasse entre o navegador e o servidor web que o teste pode cortar. O `setOffline` do
 * Playwright não alcança o service worker fora do Chromium: sem servidor, não há engano.
 * `GET /down` no controle derruba as conexões e recusa novas; `GET /up` volta.
 */
import { createServer as createControl } from 'node:http';
import { connect, createServer } from 'node:net';
import process from 'node:process';

const [listenPort, targetPort, controlPort] = process.argv.slice(2).map(Number);
const open = new Set();
let down = false;

createServer((client) => {
  if (down) return client.destroy();
  const server = connect(targetPort, 'localhost');
  for (const socket of [client, server]) {
    open.add(socket);
    // A queda de um lado encerra o outro; o erro em si não interessa.
    socket.on('error', () => {});
    socket.on('close', () => {
      open.delete(socket);
      client.destroy();
      server.destroy();
    });
  }
  client.pipe(server).pipe(client);
}).listen(listenPort);

createControl((request, response) => {
  down = request.url === '/down';
  if (down) for (const socket of open) socket.destroy();
  response.end('ok');
}).listen(controlPort, '127.0.0.1');
