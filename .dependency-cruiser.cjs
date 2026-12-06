/**
 * Limites de dependência entre pacotes e apps.
 * Fonte: docs/development/ENGINEERING_STANDARDS.md, seção 4.
 * @type {import('dependency-cruiser').IConfiguration}
 */
const internalPackages = ['chords', 'domain', 'api-client', 'design-tokens', 'sync', 'app-core'];

/** Pacotes internos que cada pacote pode importar. */
const allowedByPackage = {
  chords: [],
  'design-tokens': [],
  domain: ['chords'],
  'api-client': ['domain'],
  sync: ['domain'],
  'app-core': ['chords', 'domain', 'api-client', 'design-tokens', 'sync'],
};

const packageRules = Object.entries(allowedByPackage).map(([name, allowed]) => {
  const forbidden = internalPackages.filter((pkg) => pkg !== name && !allowed.includes(pkg));
  return {
    name: `${name}-allowed-dependencies`,
    comment: `packages/${name} só pode depender de: ${allowed.join(', ') || 'nenhum pacote interno'}`,
    severity: 'error',
    from: { path: `^packages/${name}/` },
    to: { path: forbidden.length ? `^packages/(${forbidden.join('|')})/` : '^$' },
  };
});

module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'packages-not-to-apps-or-backend',
      comment: 'Pacotes compartilhados nunca importam apps ou backend.',
      severity: 'error',
      from: { path: '^packages/' },
      to: { path: '^(apps|backend)/' },
    },
    {
      name: 'apps-not-to-backend',
      severity: 'error',
      from: { path: '^apps/' },
      to: { path: '^backend/' },
    },
    {
      name: 'backend-not-to-apps',
      severity: 'error',
      from: { path: '^backend/' },
      to: { path: '^apps/' },
    },
    {
      name: 'backend-modules-public-api',
      comment: 'Entre módulos do backend, só o index.ts. `database` é infraestrutura comum.',
      severity: 'error',
      from: { path: '^backend/src/([^/]+)/' },
      to: {
        path: '^backend/src/[^/]+/',
        pathNot: ['^backend/src/$1/', '^backend/src/database/', '^backend/src/[^/]+/index\\.ts$'],
      },
    },
    {
      name: 'web-not-to-mobile',
      severity: 'error',
      from: { path: '^apps/web/' },
      to: { path: '^apps/mobile/' },
    },
    {
      name: 'mobile-not-to-web',
      severity: 'error',
      from: { path: '^apps/mobile/' },
      to: { path: '^apps/web/' },
    },
    {
      name: 'pure-packages-no-ui-frameworks',
      comment: 'chords, domain e sync não conhecem React, Next, Expo ou React Native.',
      severity: 'error',
      from: { path: '^packages/(chords|domain|sync)/' },
      to: { path: 'node_modules/(react|react-dom|react-native|next|expo[^/]*)/' },
    },
    {
      name: 'app-core-platform-agnostic',
      comment: 'app-core é compartilhado por web e mobile: sem DOM, Next, React Native ou Expo.',
      severity: 'error',
      from: { path: '^packages/app-core/src/', pathNot: '\\.test\\.tsx?$' },
      to: { path: 'node_modules/(react-dom|react-native[^/]*|next|next-themes|expo[^/]*)/' },
    },
    ...packageRules,
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)(\\.next|\\.next-real|\\.expo|dist|coverage|node_modules)/' },
    tsPreCompilationDeps: true,
    combinedDependencies: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types', 'react-native'],
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.json'],
    },
  },
};
