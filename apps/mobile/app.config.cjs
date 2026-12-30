/** Completa o app.json com o que depende do ambiente. */
const { withOpeningLink } = require('./opening-link-plugin.cjs');
const { withStoreSigning } = require('./store-signing-plugin.cjs');

const SUFFIX = '.apps.googleusercontent.com';
const UNCONFIGURED = 'com.googleusercontent.apps.nao-configurado';

function iosUrlScheme(clientId) {
  if (!clientId?.endsWith(SUFFIX)) return UNCONFIGURED;
  return `com.googleusercontent.apps.${clientId.slice(0, -SUFFIX.length)}`;
}

function invitationDomain() {
  const origin = process.env.EXPO_PUBLIC_INVITATION_ORIGIN ?? process.env.EXPO_PUBLIC_API_URL;
  if (!origin) return null;
  const url = new URL(origin);
  return url.protocol === 'https:' && !url.port ? url.hostname : null;
}

module.exports = ({ config }) => {
  const host = invitationDomain();
  return {
    ...config,
    // O app lê em `src/providers/store-build.ts` (BR84).
    extra: { ...config.extra, storeBuild: process.env.CECILIA_STORE_BUILD === '1' },
    android: {
      ...config.android,
      ...(process.env.CECILIA_STORE_BUILD === '1' && {
        blockedPermissions: [
          ...(config.android?.blockedPermissions ?? []),
          'android.permission.SYSTEM_ALERT_WINDOW',
          'android.permission.READ_EXTERNAL_STORAGE',
          'android.permission.WRITE_EXTERNAL_STORAGE',
          'android.permission.USE_BIOMETRIC',
          'android.permission.USE_FINGERPRINT',
        ],
      }),
      ...(host && {
        intentFilters: [
          ...(config.android?.intentFilters ?? []),
          {
            action: 'VIEW',
            autoVerify: true,
            data: [
              { scheme: 'https', host, path: '/invite' },
              { scheme: 'https', host, path: '/event-invite' },
              { scheme: 'https', host, path: '/shared-setlist' },
            ],
            category: ['BROWSABLE', 'DEFAULT'],
          },
        ],
      }),
    },
    ...(host && {
      ios: {
        ...config.ios,
        associatedDomains: [...(config.ios?.associatedDomains ?? []), `applinks:${host}`],
      },
    }),
    plugins: [
      ...(config.plugins ?? []),
      'expo-sharing',
      // Aplicado mesmo sem a entrada com Google: o plugin também ajusta o Podfile, que a
      // biblioteca nativa precisa no build iOS (ADR-012). O esquema só é usado pelo Google.
      [
        'react-native-nitro-google-signin',
        { iosUrlScheme: iosUrlScheme(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID) },
      ],
      withOpeningLink,
      ...(process.env.CECILIA_STORE_BUILD === '1' ? [withStoreSigning] : []),
    ],
  };
};
