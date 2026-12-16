# Mapa de manutenção e testes

Comece pela regra ou pelo comportamento observável. Reproduza o problema com um teste que falhe, faça a menor mudança que o resolva e refatore com os testes passando. Siga os [padrões de engenharia](ENGINEERING_STANDARDS.md) e o [fluxo a partir da develop](GIT_FLOW.md).

## Onde alterar

| Responsabilidade | Ponto de entrada | Limite |
|---|---|---|
| Regras e validade offline | [domain](../../packages/domain/src) | Sem rede, banco ou interface |
| ChordPro, transposição, diagramas, riffs e afinador | [chords](../../packages/chords/src) | Transformações musicais independentes das telas |
| Contratos e comunicação com o servidor | [api-client](../../packages/api-client/src) | Compare o cliente real com o [OpenAPI](../../backend/openapi.yaml) e preserve a demonstração |
| Casos de uso dos clientes | [app-core](../../packages/app-core/src) | Orquestra as portas sem depender de React ou Expo |
| Integridade e troca da cópia local | [sync](../../packages/sync/src) | O armazenamento concreto pertence à plataforma |
| Textos e identidade visual | [i18n](../../packages/i18n/src) e [design-tokens](../../packages/design-tokens/src) | Confira pt-BR, contraste e legibilidade nos dois clientes |
| Navegação e montagem dos adaptadores | [web](../../apps/web/src) e [mobile](../../apps/mobile/src) | Instancie adaptadores em `src/providers` de cada cliente |
| Autorização, transações e persistência | [módulos do backend](../../backend/src) e [migrações](../../backend/migrations) | A API valida o acesso mesmo quando a tela esconde a ação |

Em cada módulo do servidor, siga a requisição do controller em `api` até o caso de uso em `application`. A aplicação declara portas, usa `ApplicationError` e recebe relógio, IDs e transações pelo `kernel`. `infrastructure` implementa as portas. O arquivo `*.module.ts` faz a composição. Para alterar essas fronteiras, proponha um ADR e registre o impacto.

## Por onde começar uma investigação

Os arquivos abaixo são pontos de partida para leitura e reprodução. A existência de um teste não comprova que ele passou na versão em análise.

| Cenário | Regra a preservar | Evidência executável |
|---|---|---|
| Login e recuperação | Separar cookies web de tokens do app e conferir a invalidação da sessão | [Cookies](../../backend/test/cookie-session.integration.test.ts), [recuperação](../../backend/test/password-reset.integration.test.ts), [conta mobile](../../apps/mobile/integration/account.integration.test.tsx) |
| Permissões | Distinguir papel global de capacidade em um ministério | [Papéis globais](../../backend/test/platform-roles.integration.test.ts), [associação](../../backend/test/membership.integration.test.ts) |
| Cifra e moderação | Preservar a letra ao transpor e manter uma proposta pendente fora da publicação | [Parser](../../packages/chords/src/parser.test.ts), [transposição](../../packages/chords/src/transpose-song.test.ts), [moderação](../../backend/test/moderation.integration.test.ts) |
| Calendário | Conferir o contexto da data e os critérios de sugestão | [Calendário](../../backend/test/liturgy-calendar.integration.test.ts), [sugestões](../../backend/test/suggestions.integration.test.ts) |
| Várias datas | Compartilhar repertório e manter a situação de cada data | [API](../../backend/test/event-dates.integration.test.ts), [web](../../apps/web/e2e-real/event-dates.spec.ts), [mobile](../../apps/mobile/integration/event-dates.integration.test.tsx) |
| Publicação, PDF e PowerPoint | Proteger o rascunho e distinguir a publicação da edição salva | [Revisões](../../backend/test/setlists.integration.test.ts), [PDF e PowerPoint](../../backend/test/setlist-files.integration.test.ts) |
| Link e playlist | Limitar o acesso externo à publicação e isolar a lista por proprietário | [Compartilhamento](../../backend/test/setlist-sharing.integration.test.ts), [playlist](../../backend/test/playlists.integration.test.ts) |
| Sincronização | Preservar a cópia válida em falha de integridade e conferir revogações | [Instalação](../../packages/sync/src/install-revision.test.ts), [API](../../backend/test/offline.integration.test.ts), [web](../../apps/web/e2e-real/sync.spec.ts) |
| Exclusão de conta | Revogar sessões e tratar solicitações concorrentes | [Exclusão](../../backend/test/account-deletion.integration.test.ts), [concorrência](../../backend/test/account-deletion-concurrency.integration.test.ts) |

## Como validar uma mudança

Na raiz, comece pelo pacote afetado. Para uma alteração de transposição, por exemplo, rode `pnpm --filter @missa/chords test`. Para mudanças que atravessam pacotes, execute `pnpm verify`. Esse comando reúne formatação, limites de dependência, lint, tipos, testes e builds. O [manifesto da raiz](../../package.json) define a sequência.

| Verificação adicional | Comando na raiz | Preparação |
|---|---|---|
| Cobertura | `pnpm test:coverage` | Dependências instaladas |
| API e PostgreSQL | `pnpm --filter @missa/backend test:integration` | `TEST_DATABASE_URL` apontando para banco descartável |
| Navegador em demonstração | `pnpm test:e2e` | Build web e Chromium do Playwright |
| Navegador contra API | `pnpm test:e2e:real` | Banco de teste e navegador instalado |
| App contra API | `pnpm test:integration:mobile` | Banco de teste. Os recursos nativos são simulados |
| Restauração | `pnpm --filter @missa/backend test:restore` | Binários locais do PostgreSQL, incluindo `initdb` |

Mantenha o banco de testes separado de desenvolvimento e produção. Consulte a [preparação do backend](../../backend/README.md#testes-de-integração) e a [matriz da CI](../../.github/workflows/ci.yml). O build mobile exporta o bundle. O [aceite offline](OFFLINE_ACCEPTANCE.md) ainda exige reinício em modo avião e registro por plataforma.

Ao entregar, documente o requisito afetado, arquivos, verificações executadas, falhas e limitações. Se mudou o contrato, confira a tabela do backend, o OpenAPI, os clientes e os testes de integração. Se mudou a jornada, atualize também o [guia de uso](../product/GUIA_DE_USO.md).
