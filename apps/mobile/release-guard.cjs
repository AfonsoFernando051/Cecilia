/**
 * Um build de publicação nunca leva a demonstração: sem o modo definido, o app sairia com
 * contas fictícias e nada gravado, sem avisar. O modo é fixado no bundle, e o bundle de
 * publicação é o que o Gradle e o Xcode pedem com `export:embed --dev false`.
 */
function isReleaseBundle(argv) {
  const dev = argv.indexOf('--dev');
  return (
    argv.includes('export:embed') && (argv.includes('--dev=false') || argv[dev + 1] === 'false')
  );
}

function validIosGoogleSettings(env) {
  const web = env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  const ios = env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  if (!web && !ios) return true;
  const clientId = /^[a-zA-Z0-9-]+\.apps\.googleusercontent\.com$/;
  return clientId.test(web) && clientId.test(ios);
}

function assertReleaseUsesRealApi(argv, env) {
  if (!isReleaseBundle(argv)) return;
  if (env.EXPO_PUBLIC_API_MODE !== 'real') {
    throw new Error(
      'Build de publicação recusado: ele sairia em modo demonstração. Defina EXPO_PUBLIC_API_MODE=real e EXPO_PUBLIC_API_URL (ver apps/mobile/.env.example).',
    );
  }
  const ios =
    argv.includes('--platform=ios') ||
    argv.some((arg, index) => arg === '--platform' && argv[index + 1] === 'ios');
  if (ios && !validIosGoogleSettings(env)) {
    throw new Error(
      'Para o Google no iOS, configure EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID e EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ou deixe ambos vazios para usar apenas e-mail.',
    );
  }
}

module.exports = { assertReleaseUsesRealApi, validIosGoogleSettings };
