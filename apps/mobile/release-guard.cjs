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

function assertReleaseUsesRealApi(argv, env) {
  if (!isReleaseBundle(argv) || env.EXPO_PUBLIC_API_MODE === 'real') return;
  throw new Error(
    'Build de publicação recusado: ele sairia em modo demonstração. Defina EXPO_PUBLIC_API_MODE=real e EXPO_PUBLIC_API_URL (ver apps/mobile/.env.example).',
  );
}

module.exports = { assertReleaseUsesRealApi };
