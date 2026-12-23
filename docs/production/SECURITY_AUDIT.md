# Auditoria defensiva de preparação

[Frente 2 · segurança, retenção e orientações de privacidade em 21/12/2026](SECURITY_PRIVACY_2026-12-21.md)

**16/12/2026 · revisão 257bc42.** Revisão de código, configuração, dependências e testes existentes de isolamento. Os ensaios com escrita usaram PostgreSQL descartável em loopback. As únicas chamadas de operação à homologação foram de leitura, descritas na [conferência das sondas](OBSERVABILITY_CHECK.md). Sem análise de contas ou dados de produção.

## Evidência coletada

| Área | Controle observado | O que conferir antes de publicar |
|---|---|---|
| Identidade | [Verificador ES256](../../backend/src/identity/infrastructure/jose-access-tokens.ts) confere emissor, audiência, expiração, conta e sessão. A [guarda](../../backend/src/identity/api/auth-guard.ts) exige sessão ativa e separa papéis globais. | Chaves, emissor e audiência distintos por ambiente. Exercitar renovação, logout e revogação no candidato. |
| Navegador | [Cookies](../../backend/src/identity/api/session-cookies.ts) com SameSite estrito e HttpOnly para acesso e renovação. Escritas por cookie conferem origem e CSRF. A [configuração](../../backend/src/config.ts) recusa origens HTTP em produção. | Conferir HTTPS e origem efetiva, inclusive retorno Google, links e redefinição. Fechar DEM-040 sobre CSP sem quebrar o worker offline, PDF e login. |
| Ministérios | Testes de associação, papel global, compartilhamento e manifesto offline passaram no banco isolado. | Repetir com contas sintéticas de dois grupos depois da integração do Claude, sobretudo ao mudar planos e notificações. |
| Dispositivo | [SecureStore](../../apps/mobile/src/providers/secure-secret-store.ts) guarda segredos e a [base SQLite](../../apps/mobile/src/providers/sqlite-offline-store.ts) separa cópias por conta. Na web o [IndexedDB](../../apps/web/src/features/downloads/indexeddb-offline-store.ts) persiste o conteúdo e o [worker](../../apps/web/public/offline-worker.js) instala a interface sem credenciais. | Separar arquivos por conta não comprova criptografia. Validar acesso em aparelho compartilhado, logout, remoção, expiração, reinstalação e backup do SO. |
| Operação | [Cabeçalhos da API](../../backend/src/kernel/api/response-headers.ts), código de suporte e [controle de logs](../../backend/test/observability.integration.test.ts) cobertos em testes. | Revisar também logs da borda, terceiros e migrações. Confirmar IP de origem por rede externa antes de depender dos limites por endereço. |
| Entrega | [.dockerignore](../../.dockerignore) exclui vários segredos. O diretório de enriquecimento local requer atenção no contexto de build. | Construir em checkout limpo. Conferir artefatos e assinatura de distribuição, segredos restritos à API e ausência de dados locais nas imagens. |

## Testes de regressão

**161 testes aprovados em 13 arquivos** em 26,34 s, PostgreSQL 17.7 e Node 22.23.4. Em banco descartável separado e com `TEST_DATABASE_URL` exclusivo de teste, executar com Bash a partir da raiz.

~~~bash
cd backend
node_modules/.bin/vitest run --maxWorkers=2 test/{auth,session,cookie-session,account-deletion,account-deletion-concurrency,attempt-limit,membership,platform-roles,offline,notifications,observability,response-headers,setlist-sharing}.integration.test.ts
~~~

O ensaio cobre também a suspensão e a exclusão da conta. A [auditoria de privacidade](PRIVACY_AUDIT.md) identificou perguntas não respondidas por esses casos, inclusive o tratamento posterior dos dados de notificações. A aprovação técnica não atesta conformidade jurídica.

## Dependências

No worktree isolado, `pnpm install --offline --frozen-lockfile` reutilizou 1.117 pacotes sem downloads nem alteração do lockfile. O pnpm informou scripts de instalação aguardando aprovação, inclusive expo-sqlite. Nenhuma aprovação adicional foi concedida. A contagem de auditoria segue a métrica `totalDependencies` do pnpm e não corresponde à contagem da instalação.

| Comando | Total avaliado | Avisos retornados |
|---|---:|---:|
| `pnpm audit --json` | 1.291 | 0 |
| `pnpm audit --prod --json` | 875 | 0 |

Resultado pontual do registro consultado. Repetir com o lockfile final após os PRs, rever mudanças nativas, bibliotecas dos sistemas operacionais, imagens e dependências Gradle/CocoaPods separadamente. Esta checagem não avalia todos esses componentes nem autoriza atualizar pacotes durante uma entrega paralela.

## Critérios para interromper o lançamento

Não promover se uma sessão revogada continuar com acesso online, se uma conta puder abrir a cópia privada de outra após logout, se uma imagem incluir material sensível, se faltarem evidências de autorização do catálogo ou se credenciais e conteúdo privado aparecerem na telemetria. Preservar somente evidência sanitizada e seguir o [procedimento de incidentes](INCIDENT_RESPONSE.md).
