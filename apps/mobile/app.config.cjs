/** Completa o app.json com o que depende do ambiente. */
const SUFFIX = '.apps.googleusercontent.com';
const UNCONFIGURED = 'com.googleusercontent.apps.nao-configurado';

function iosUrlScheme(clientId) {
  if (!clientId?.endsWith(SUFFIX)) return UNCONFIGURED;
  return `com.googleusercontent.apps.${clientId.slice(0, -SUFFIX.length)}`;
}

module.exports = ({ config }) => ({
  ...config,
  plugins: [
    ...(config.plugins ?? []),
    'expo-sharing',
    // Aplicado mesmo sem a entrada com Google: o plugin também ajusta o Podfile, que a
    // biblioteca nativa precisa no build iOS (ADR-012). O esquema só é usado pelo Google.
    [
      'react-native-nitro-google-signin',
      { iosUrlScheme: iosUrlScheme(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID) },
    ],
  ],
});
