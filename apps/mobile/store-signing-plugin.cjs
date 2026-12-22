const { withAppBuildGradle } = require('expo/config-plugins');

// O modelo do Expo assina release com debug. A loja recebe o AAB assinado à parte.
function unsignedRelease(source) {
  const block =
    /(^[ \t]*release\s*\{[^{}]*?^[ \t]*signingConfig[ \t]+)(?:signingConfigs\.debug|null)(?=[ \t]*\r?$)/gm;
  if (source.match(block)?.length !== 1) {
    throw new Error('Revise a assinatura do build release no modelo Android do Expo.');
  }
  return source.replace(block, '$1null');
}

function withStoreSigning(config) {
  return withAppBuildGradle(config, (mod) => {
    mod.modResults.contents = unsignedRelease(mod.modResults.contents);
    return mod;
  });
}

module.exports = { withStoreSigning, unsignedRelease };
