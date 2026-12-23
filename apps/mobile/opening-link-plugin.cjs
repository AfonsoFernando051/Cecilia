/**
 * Link de convite ou de repertório que traz de volta o app encerrado pelo Android (DEM-082).
 *
 * Com o app em segundo plano, o Android pode encerrar o processo. Ao tocar no link, ele recria a
 * tela com o pedido que a abriu da primeira vez e entrega o link por `onNewIntent`, antes de o
 * JavaScript existir. O React Native descarta o link nesse momento, e o `Linking.getInitialURL`,
 * que o Expo Router usa no Android, lê o pedido antigo: o app abria no Início. Guardar o pedido
 * novo com `setIntent` faz o link ser achado quando o JavaScript começa.
 */
const { withMainActivity } = require('expo/config-plugins');

const ACTIVITY = 'class MainActivity : ReactActivity() {\n';
const INTENT_IMPORT = 'import android.content.Intent\n';
const KEEPS_LINK = 'setIntent(intent)\n    super.onNewIntent(intent)';
const ON_NEW_INTENT = `  // O React Native descarta o link que chega antes do JavaScript; o getInitialURL o acha aqui.
  override fun onNewIntent(intent: Intent) {
    ${KEEPS_LINK}
  }

`;

function withIntentImport(source) {
  if (source.includes(INTENT_IMPORT)) return source;
  // Há sempre um import: o do ReactActivity, que a classe estende.
  const firstImport = source.indexOf('\nimport ');
  return `${source.slice(0, firstImport + 1)}${INTENT_IMPORT}${source.slice(firstImport + 1)}`;
}

function keepOpeningLink(source) {
  if (source.includes(KEEPS_LINK)) return source;
  if (!source.includes(ACTIVITY)) {
    throw new Error('O plugin do link não achou a classe MainActivity gerada pelo prebuild.');
  }
  if (source.includes('fun onNewIntent(')) {
    throw new Error(
      'MainActivity já tem onNewIntent: junte a ele o setIntent(intent) deste plugin.',
    );
  }
  return withIntentImport(source).replace(ACTIVITY, `${ACTIVITY}${ON_NEW_INTENT}`);
}

function withOpeningLink(config) {
  return withMainActivity(config, (activity) => {
    if (activity.modResults.language !== 'kt') {
      throw new Error('O plugin do link espera a MainActivity em Kotlin.');
    }
    return {
      ...activity,
      modResults: {
        ...activity.modResults,
        contents: keepOpeningLink(activity.modResults.contents),
      },
    };
  });
}

module.exports = { keepOpeningLink, withOpeningLink };
