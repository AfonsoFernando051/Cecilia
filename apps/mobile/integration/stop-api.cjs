module.exports = async () => {
  const server = globalThis.apiServer;
  if (!server || server.exitCode !== null) return;
  const closed = new Promise((done) => server.once('close', done));
  // Ao receber o sinal, o servidor remove o schema descartável.
  server.kill('SIGTERM');
  await closed;
};
