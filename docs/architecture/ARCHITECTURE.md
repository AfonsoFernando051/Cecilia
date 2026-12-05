# Arquitetura inicial
## ADR-001 — Stack proposta (backend substituído pelo ADR-006)
Next.js web; React Native/Expo mobile; TypeScript strict; Java 21/Spring Boot; PostgreSQL/Flyway; Supabase Auth (OIDC/JWT, validar configuração); Spring Security; OpenAPI; pnpm/Turborepo; Docker; GitHub Actions; EAS. A proposta original de backend foi substituída pelo ADR-006.

## ADR-002 — Monólito modular
Módulos identity, ministries, catalog, moderation, events, setlists, liturgy, sync, entitlements. API REST /api/v1; DTOs separados de entidades; autorização no servidor; migrações versionadas; sem microsserviços. PostgreSQL full-text/trigram para busca inicial.

## ADR-003 — Cifras
ChordPro como fonte canônica; parser TypeScript compartilhado, AST com segmentos acorde/letra, renderização específica por plataforma. Transpor raiz e baixo, preservar qualidade e extensões; escolher grafia conforme tonalidade. Testar C/G, F#m7, Bb9, G7M, retorno de 12 semitons e texto malformado. Nunca inferir acordes de espaços na renderização final.

## ADR-004 — Offline
Expo SQLite no mobile; IndexedDB/Dexie e service worker na web. Adaptadores de armazenamento separados. Manifesto de revisão com IDs, versões, hashes, direitos/validade e payload de cifras; baixar em staging, validar e trocar ponteiro atomicamente. Manter cópia anterior se falhar. Sincronizar ao abrir, reconectar e por ação manual. Não armazenar tokens em cache de conteúdo; mobile SecureStore e web sessão segura conforme integração. Cache segregado por conta, limpar logout. Sem edição compartilhada offline; preferências locais não precisam de resolução distribuída. Prazo de acesso offline a aprovar com licenciamento e segurança. Navegador pode remover dados; testar persistência e avisar usuário.

## ADR-005 — Liturgia
Adaptador de fonte autorizada, importação versionada, calendário brasileiro com configurações regionais, revisão editorial. Não inventar leituras ou regras. Sugestões por filtros e pontuação explicável; testes de Advento, Quaresma, Páscoa, solenidades e transferências. Fonte ainda não escolhida.

## ADR-006 — Backend em NestJS e PostgreSQL
Decisão de 2026-11-30. Adotar TypeScript com NestJS sobre Node.js 22, PostgreSQL e migrations SQL com `node-pg-migrate`. O backend fica em `backend/` no workspace pnpm. A decisão altera a stack de servidor do ADR-001 e preserva a divisão em módulos do ADR-002.

O monorepo já tem regras de domínio e contratos em TypeScript. A API reaproveita essas regras no servidor e publica um contrato REST para web e mobile. O ganho esperado é reduzir duplicação e manutenção de ferramentas. O tamanho da hospedagem depende de medição com a aplicação em uso.

O primeiro recorte da E2 valida JWTs assimétricos por JWKS, mantém uma conta local por emissor e sujeito, e autoriza consultas por associação ativa. A criação de ministério, papéis, capacidades e associação inicial é atômica no PostgreSQL. As tabelas impedem que uma associação aponte para papel de outro ministério. O provedor de identidade emite os tokens. O teste de integração usa chaves locais e PostgreSQL real.

## ADR-007 — Camada de aplicação compartilhada (`packages/app-core`)
Decisão de 2026-12-01, aprovada para a jornada mobile. Web e mobile usam os mesmos hooks de sessão, ministério ativo, preferências, downloads, editor de repertório, modo músico e gestão de ministério, além da formatação de datas, calendário e mensagens em pt-BR.

O pacote depende de `chords`, `domain`, `api-client`, `design-tokens` e `sync`, com React e TanStack Query como dependências pares. Não importa DOM, Next.js, React Native nem Expo. Cada app fornece na sua raiz de composição as portas de plataforma (`PlatformServices`: cliente de dados, relógio, gerador de identificadores e hash). Telas, navegação, componentes e recursos nativos continuam em cada app.

Impacto: a lógica saiu de `apps/web` com seus testes; correções de regra passam a valer nas duas plataformas. Em troca, mudar um hook exige verificar web e mobile.

## API inicial
O [contrato OpenAPI](../../backend/openapi.yaml) descreve as rotas entregues em `/api/v1`. A lista abaixo inclui as rotas que ainda precisam ser detalhadas.

GET /me; GET/POST /ministries; GET /ministries/{id}; POST /ministries/{id}/invitations; POST /ministries/{id}/invitations/{invitationId}/revoke; POST /invitations/accept; PATCH /ministries/{id}/members/{memberId}; PUT /ministries/{id}/roles/{roleId}/capabilities; GET /songs; POST /songs/submissions; GET /songs/{id}; POST /songs/{id}/versions; GET /songs/{id}/versions/{versionId}; POST /songs/{id}/reports; GET /moderation/queue; GET /moderation/songs/{id}; POST /moderation/submissions/{id}/decision; POST /moderation/songs/{id}/take-down; POST /moderation/songs/{id}/dismiss-reports; GET/POST /ministries/{id}/events; GET/PATCH /events/{id}; POST /events/{id}/cancel; GET /events/{id}/setlist; PUT /events/{id}/setlist/draft; POST /events/{id}/setlist/publish; GET /events/{id}/offline-manifest; GET /liturgy/calendar?date=&region=; GET /liturgy/suggestions?eventId=&moment=; GET /me/entitlements. Paginação, erros padronizados, If-Match para concorrência e idempotência de publicação.
