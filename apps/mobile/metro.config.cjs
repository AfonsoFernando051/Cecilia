/** A configuração padrão do Expo, com a recusa de publicar a demonstração. */
const { getDefaultConfig } = require('expo/metro-config');
const { assertReleaseUsesRealApi } = require('./release-guard.cjs');

assertReleaseUsesRealApi(process.argv, process.env);

module.exports = getDefaultConfig(__dirname);
