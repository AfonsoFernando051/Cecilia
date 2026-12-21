/**
 * Limites de dependência entre pacotes, apps e camadas (Clean Architecture, ADR-018).
 * Fonte: docs/development/ENGINEERING_STANDARDS.md, seção 4.
 * @type {import('dependency-cruiser').IConfiguration}
 */
const internalPackages = [
  'chords',
  'domain',
  'api-client',
  'design-tokens',
  'sync',
  'app-core',
  'i18n',
];

/** Pacotes internos que cada pacote pode importar. */
const allowedByPackage = {
  chords: [],
  'design-tokens': [],
  domain: ['chords'],
  'api-client': ['domain'],
  sync: ['domain'],
  i18n: ['domain'],
  'app-core': ['chords', 'domain', 'api-client', 'design-tokens', 'sync', 'i18n'],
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

/** Bibliotecas instaladas e módulos do Node: o que o núcleo puro e os casos de uso não importam. */
const librariesAndRuntime = [
  'npm',
  'npm-dev',
  'npm-optional',
  'npm-peer',
  'npm-bundled',
  'npm-no-pkg',
  'npm-unknown',
  'core',
];

/** Camadas de cada módulo do backend: api → application ← infrastructure (ADR-018). */
const backendLayerRules = [
  {
    name: 'backend-application-framework-free',
    comment:
      'Casos de uso e portas não importam NestJS, pg, jose, zod, módulos do Node nem outra biblioteca: o que precisam do mundo entra por porta.',
    severity: 'error',
    from: { path: '^backend/src/[^/]+/application/', pathNot: '\\.test\\.ts$' },
    to: { dependencyTypes: librariesAndRuntime },
  },
  {
    name: 'backend-application-inward',
    comment:
      'A aplicação depende só da própria aplicação e da aplicação do núcleo. O que vem de outro módulo entra por uma porta declarada aqui e ligada na composição (*.module.ts).',
    severity: 'error',
    from: { path: '^backend/src/([^/]+)/application/' },
    to: {
      path: '^backend/',
      pathNot: ['^backend/src/$1/application/', '^backend/src/kernel/application/'],
    },
  },
  {
    name: 'backend-application-shared-core-only',
    comment:
      'Dos pacotes compartilhados, a aplicação usa o domínio, as cifras e os tipos do contrato (raiz de @missa/api-client), nunca adaptadores nem código de cliente.',
    severity: 'error',
    from: { path: '^backend/src/[^/]+/application/' },
    to: {
      path: '^packages/',
      pathNot: ['^packages/(domain|chords)/', '^packages/api-client/src/index\\.ts$'],
    },
  },
  {
    name: 'backend-application-contract-types-only',
    comment:
      'Do contrato (@missa/api-client), a aplicação usa só tipos: erros, chaves de cache e o resto do código de cliente não entram no servidor.',
    severity: 'error',
    from: { path: '^backend/src/[^/]+/application/' },
    to: { path: '^packages/api-client/', dependencyTypesNot: ['type-only'] },
  },
  {
    name: 'backend-api-not-to-infrastructure',
    comment: 'Controllers chamam casos de uso; nunca repositórios, SQL ou adaptadores.',
    severity: 'error',
    from: { path: '^backend/src/[^/]+/api/' },
    to: { path: ['^backend/src/[^/]+/infrastructure/', '^backend/src/database/'] },
  },
  {
    name: 'backend-infrastructure-not-to-api',
    comment: 'Adaptadores implementam portas da aplicação e não conhecem HTTP.',
    severity: 'error',
    from: { path: '^backend/src/[^/]+/infrastructure/' },
    to: { path: '^backend/src/[^/]+/api/' },
  },
];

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
      comment:
        'Entre módulos do backend, só o index.ts. `database` e `kernel` são infraestrutura e núcleo comuns.',
      severity: 'error',
      from: { path: '^backend/src/([^/]+)/' },
      to: {
        path: '^backend/src/[^/]+/',
        pathNot: [
          '^backend/src/$1/',
          '^backend/src/database/',
          '^backend/src/kernel/',
          '^backend/src/[^/]+/index\\.ts$',
        ],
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
      name: 'pure-packages-no-io',
      comment:
        'chords, domain e sync são o núcleo puro: sem bibliotecas nem módulos do Node. Relógio, IDs, hash e armazenamento entram por porta.',
      severity: 'error',
      from: { path: '^packages/(chords|domain|sync)/src/', pathNot: '\\.test\\.ts$' },
      to: { dependencyTypes: librariesAndRuntime },
    },
    {
      name: 'app-core-no-adapter-runtime',
      comment:
        'A camada de aplicação dos clientes usa as portas de @missa/api-client; os adaptadores HTTP e mock são escolhidos na raiz de composição de cada app.',
      severity: 'error',
      from: {
        path: '^packages/app-core/src/',
        pathNot: ['\\.test\\.tsx?$', '^packages/app-core/src/test/'],
      },
      to: { path: '^packages/api-client/src/(http|mock)/', dependencyTypesNot: ['type-only'] },
    },
    {
      name: 'app-core-platform-agnostic',
      comment: 'app-core é compartilhado por web e mobile: sem DOM, Next, React Native ou Expo.',
      severity: 'error',
      from: { path: '^packages/app-core/src/', pathNot: '\\.test\\.tsx?$' },
      to: { path: 'node_modules/(react-dom|react-native[^/]*|next|next-themes|expo[^/]*)/' },
    },
    {
      name: 'tuner-no-network',
      comment:
        'O afinador funciona sem o servidor e o som não sai do aparelho (BR26, BR27, ADR-033, ADR-048): a captura, o retorno pela voz, o caso de uso e as telas do afinador não importam @missa/api-client, nem só os tipos.',
      severity: 'error',
      from: {
        path: [
          '^packages/app-core/src/tuner/',
          '^packages/app-core/src/vocal/',
          '^packages/app-core/src/platform/use-microphone-capture',
          '^apps/[^/]+/src/features/tuner/',
        ],
      },
      to: { path: '^packages/api-client/' },
    },
    ...packageRules,
    ...backendLayerRules,
  ],
  options: {
    // Bibliotecas entram no grafo como folhas: sem isso, as regras sobre elas nunca disparam.
    doNotFollow: { path: 'node_modules' },
    // Só as saídas de build do próprio workspace. Um padrão solto (`/dist/`) também tiraria
    // do grafo as bibliotecas publicadas em `dist/`, como jose, nodemailer e next-themes.
    exclude: {
      path: '^(apps|backend|packages)/[^/]+/(\\.next|\\.next-real|\\.expo|dist|coverage)/',
    },
    tsPreCompilationDeps: true,
    combinedDependencies: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types', 'react-native'],
      extensions: ['.ts', '.tsx', '.js', '.jsx', '.json'],
    },
  },
};
