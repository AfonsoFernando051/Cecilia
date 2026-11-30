# Arquitetura inicial
## ADR-001 — Stack proposta
Next.js web; React Native/Expo mobile; TypeScript strict; Java 21/Spring Boot; PostgreSQL/Flyway; Supabase Auth (OIDC/JWT, validar configuração); Spring Security; OpenAPI; pnpm/Turborepo; Docker; GitHub Actions; EAS. Escolher versões estáveis compatíveis no bootstrap e registrar lockfiles. Não há validação de dependências nesta etapa.

## ADR-002 — Monólito modular
Módulos identity, ministries, catalog, moderation, events, setlists, liturgy, sync, entitlements. API REST /api/v1; DTOs separados de entidades; autorização no servidor; migrações versionadas; sem microsserviços. PostgreSQL full-text/trigram para busca inicial.

## ADR-003 — Cifras
ChordPro como fonte canônica; parser TypeScript compartilhado, AST com segmentos acorde/letra, renderização específica por plataforma. Transpor raiz e baixo, preservar qualidade e extensões; escolher grafia conforme tonalidade. Testar C/G, F#m7, Bb9, G7M, retorno de 12 semitons e texto malformado. Nunca inferir acordes de espaços na renderização final.

## ADR-004 — Offline
Expo SQLite no mobile; IndexedDB/Dexie e service worker na web. Adaptadores de armazenamento separados. Manifesto de revisão com IDs, versões, hashes, direitos/validade e payload de cifras; baixar em staging, validar e trocar ponteiro atomicamente. Manter cópia anterior se falhar. Sincronizar ao abrir, reconectar e por ação manual. Não armazenar tokens em cache de conteúdo; mobile SecureStore e web sessão segura conforme integração. Cache segregado por conta, limpar logout. Sem edição compartilhada offline; preferências locais não precisam de resolução distribuída. Prazo de acesso offline a aprovar com licenciamento e segurança. Navegador pode remover dados; testar persistência e avisar usuário.

## ADR-005 — Liturgia
Adaptador de fonte autorizada, importação versionada, calendário brasileiro com configurações regionais, revisão editorial. Não inventar leituras ou regras. Sugestões por filtros e pontuação explicável; testes de Advento, Quaresma, Páscoa, solenidades e transferências. Fonte ainda não escolhida.

## API inicial (contratos a detalhar)
GET /me; GET/POST /ministries; POST /ministries/{id}/invitations; PATCH /ministries/{id}/members/{memberId}; GET /songs; POST /songs/submissions; GET /songs/{id}/versions/{versionId}; POST /moderation/submissions/{id}/decision; GET/POST /ministries/{id}/events; GET/PUT /events/{id}/setlist/draft; POST /events/{id}/setlist/publish; GET /events/{id}/offline-manifest; GET /liturgy/calendar?date=&region=; GET /liturgy/suggestions?eventId=&moment=; GET /me/entitlements. Paginação, erros padronizados, If-Match para concorrência e idempotência de publicação.
