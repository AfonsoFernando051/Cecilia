# Padrões de engenharia

Vale para todo código do projeto, escrito por pessoas ou agentes. Complementa o `CLAUDE.md` e a documentação de produto e arquitetura; em conflito de requisito, o PRD prevalece. Ferramentas e metas numéricas marcadas como **proposta** são validadas no bootstrap (E1).

## 1. TDD é o fluxo padrão
1. **Lista**: derive os casos de teste dos critérios de aceite (RF/RNF), regras (BR) e histórias (US), incluindo erros e bordas.
2. **Red**: escreva um teste, execute e confirme que falha pelo motivo esperado. Erro de import ou de sintaxe não conta.
3. **Green**: escreva o mínimo de código para passar.
4. **Refactor**: melhore nomes e estrutura com os testes verdes, sem mudar comportamento.
5. Repita, um comportamento por vez.

Regras:
- Nenhum código de produção com lógica nasce sem um teste que falhou antes.
- Correção de bug começa por um teste que reproduz o bug.
- Nunca apague, ignore (`skip`, `@Disabled`) ou afrouxe um teste para o build passar. Se o teste estiver errado, explique e corrija.
- Código legado ou sem teste: antes de alterar, escreva testes de caracterização.
- Exceções: configuração, scaffold, código gerado e estilo puramente visual. Nesses casos verifique por build, typecheck, screenshot ou checagem de acessibilidade e diga isso no relatório. Spikes são descartados, não promovidos.

### Qualidade dos testes
- Teste comportamento pela interface pública, não detalhes internos.
- Estrutura Arrange-Act-Assert; um motivo de falha por teste; nome descreve cenário e resultado esperado.
- Rápidos, independentes, repetíveis: sem rede real, relógio real, aleatoriedade ou ordem entre testes. Injete relógio, IDs e fontes externas.
- Dublês apenas nas fronteiras (rede, armazenamento, tempo, autenticação). Prefira fakes em memória; não faça mock do que está sob teste.
- Pirâmide: muitos unitários (domínio, cifras, sync), integração nas fronteiras (API, banco, armazenamento), poucos E2E nas jornadas principais.
- Fixtures usam músicas e dados fictícios; nunca dados litúrgicos apresentados como reais.

### Casos obrigatórios por área
| Área | Casos mínimos | Origem |
|---|---|---|
| Transposição | C/G, F#m7, Bb9, G7M, baixo invertido, ida e volta de 12 semitons, letra intacta, ChordPro malformado | ADR-003, RF18 |
| Autorização | acesso cruzado entre ministérios, capacidade revogada, último administrador | RNF01, BR02, BR03 |
| Convites | válido para várias pessoas, expirado, revogado, de quem saiu depois de ele ser criado | RF03, BR13 |
| Repertório | ordem, repetição, tom por item, tom pessoal, revisão publicada imutável, concorrência | RF14–16, RF19, BR06, BR10 |
| Offline | download interrompido, hash inválido, troca atômica, cópia anterior preservada, logout limpa dados | ADR-004, RF20–23 |
| Liturgia | Advento, Quaresma, Páscoa, solenidades, transferências, ausência de sugestão | ADR-005, BR08, BR09, BR15 |
| Afinador | senoides de B0 a C7 a 44,1 e 48 kHz (até 1 cent); harmônicos e fundamental fraca ou ausente sem erro de oitava; ruído com SNR de 20 dB (até 3 cents); silêncio, ruído puro, DC e sinal saturado sem leitura; Lá de referência; histerese da nota e da corda; afinado em ±5 e ±8 cents; permissão só com o afinador aberto; parada ao desmontar e em segundo plano; blocos tardios ignorados | ADR-033, RF31, BR26, BR27 |

### Ferramentas (proposta)
- Pacotes TS e web: Vitest, Testing Library, Playwright para E2E.
- Jornadas da web: [`openSection`](../../apps/web/e2e/open-section.ts) troca de seção e espera a tela nova, e [`axeViolations`](../../apps/web/e2e/axe.ts) mede a acessibilidade depois que as cores assentam.
- Mobile: Jest com `jest-expo`, React Native Testing Library.
- Integração dos apps com o backend e o PostgreSQL de verdade: a web no navegador (`apps/web/e2e-real/`) e o mobile em Jest (`apps/mobile/integration/`), com o app inteiro montado pelas rotas, como Android, e só o que é do aparelho simulado. Essas suítes usam rede e relógio reais. E2E no aparelho a decidir.
- Backend: Vitest com testes HTTP, chaves de teste e PostgreSQL real. A CI fornece o banco de integração.

### Cobertura (proposta)
Linhas e ramos: 90% em `packages/chords`, `packages/domain`, `packages/sync` e no domínio do backend; 80% no restante da lógica. Cobertura aponta lacunas; não escreva teste sem asserção útil para atingir número.

## 2. Código limpo
- Nomes revelam intenção e usam o vocabulário do domínio (`Setlist`, `SongVersion`, `Ministry`). Código em inglês, UI em pt-BR.
- Funções pequenas, um nível de abstração, poucos parâmetros (agrupe em objeto), sem flag booleana que alterna comportamento.
- Retorno antecipado em vez de aninhamento. Sem números ou strings mágicas.
- Comentários explicam o porquê. Sem código morto, comentado ou TODO sem contexto.
- Imutabilidade por padrão; efeitos colaterais nas bordas; funções puras no domínio.
- Torne estados inválidos irrepresentáveis (uniões discriminadas, enums, value objects).
- KISS e YAGNI: implemente o escopo da etapa. DRY para conhecimento, não para semelhança acidental; abstraia a partir da terceira repetição.
- Erros explícitos e tipados; nunca engula exceção. Valide entrada externa na fronteira e confie nos tipos dentro dela.
- TypeScript: `strict` e `noUncheckedIndexedAccess`; sem `any`; `as` e `!` só com justificativa.
- Backend TypeScript: valide entradas HTTP em execução, use injeção por construtor e mantenha o acesso ao banco em `infrastructure` (ADR-018).

## 3. Alta coesão
- Cada módulo, classe ou componente tem uma responsabilidade e um motivo para mudar.
- Organize por funcionalidade ou domínio, não por tipo técnico global (`controllers/`, `hooks/` para tudo).
- O que muda junto fica junto: testes unitários ao lado do código e testes HTTP em `backend/test/`.
- Sem depósitos genéricos (`utils`, `helpers`, `common`, `Manager`) para lógica de domínio.
- Componente de UI apresenta; regra de negócio vive em domínio, caso de uso ou hook dedicado.
- Sinais para dividir: nome com "e", muitos parâmetros de construtor, testes com preparação extensa.

## 4. Baixo acoplamento
- Dependa de contratos nas fronteiras (portas e adaptadores): armazenamento, API, autenticação, liturgia, relógio.
- Composição em vez de herança. Respeite a Lei de Deméter. Aplique SOLID onde reduzir acoplamento real, sem interfaces sem propósito.
- Cada módulo expõe uma API pública pequena; proibido importar arquivos internos de outro módulo e criar ciclos.

### Clean Architecture (ADR-018)
A dependência só aponta para dentro: detalhes dependem de políticas, nunca o contrário.

| Círculo | Onde fica | Não conhece |
|---|---|---|
| Entidades | `packages/chords`, `packages/domain` | framework, I/O, biblioteca de plataforma |
| Casos de uso | `backend/src/<módulo>/application`; `packages/sync`; `packages/app-core` | banco, HTTP, adaptador concreto |
| Adaptadores | `backend/src/<módulo>/api` e `infrastructure`; `packages/api-client/src/http` e `src/mock`; armazenamento nos apps | regra de negócio |
| Frameworks e composição | `*.module.ts`, `app.ts`, `main.ts`; `apps/*/src/providers` | — |

- A regra nova entra no círculo mais interno que a comporta: regra pura em `domain`, orquestração no caso de uso.
- O caso de uso declara a porta de que precisa; o adaptador a implementa; só a composição escolhe o adaptador.
- Na dúvida entre duas camadas, fique com a mais interna e sem dependências.

### Monorepo TypeScript (dependências permitidas)
| Origem | Pode depender de |
|---|---|
| `packages/chords` | nenhum pacote interno |
| `packages/design-tokens` | nenhum pacote interno |
| `packages/domain` | `chords` |
| `packages/api-client` | `domain` |
| `packages/sync` | `domain` |
| `packages/i18n` | `domain`, só para os tipos (ADR-027) |
| `packages/app-core` | `chords`, `domain`, `api-client`, `design-tokens`, `sync`, `i18n` (ADR-007) |
| `apps/web`, `apps/mobile` | qualquer pacote |
| `backend/` | pacotes compartilhados |

- Apps e backend se comunicam pelo contrato HTTP. Pacotes compartilhados desconhecem os aplicativos e o servidor. Web e mobile não se importam.
- `chords`, `domain` e `sync` não conhecem React, Next.js, Expo, DOM ou armazenamento concreto. Adaptadores (Dexie, SQLite) ficam nos apps.
- `app-core` usa React e TanStack Query, mas nenhuma API de plataforma; o que muda entre web e mobile entra por `PlatformServices`.
- `app-core` depende das portas de `@missa/api-client` (`src/ports.ts`); dos adaptadores `http` e `mock`, só tipos. Quem cria o adaptador (HTTP ou mock, armazenamento, segredos) é a raiz de composição do app: `apps/web/src/providers/app-providers.tsx` e `apps/mobile/src/providers/mobile-providers.tsx`. Telas recebem tudo pelos hooks de `app-core` ou pelo contexto.
- API pública declarada em `exports` do `package.json`.
- Texto de interface não fica no domínio nem escrito no código dos apps: entra no catálogo de `@missa/i18n` e é lido por `useMessages()` (ADR-027).

### Backend (monólito modular, ADR-002 e ADR-018)
- Módulos: identity, ministries, catalog, moderation, events, setlists, liturgy, sync, entitlements, usage. `kernel` guarda o que é comum: `ApplicationError`, as portas `Clock`, `Ids`, `Transactions` e `ErrorLog` e seus adaptadores.
- Estrutura de cada módulo:

```text
backend/src/<módulo>/
  application/          casos de uso (classes simples), ports.ts e testes unitários *.test.ts
  infrastructure/       adaptadores das portas: Postgres*, bibliotecas, node:*
  api/                  controllers, guards e schemas zod
  <módulo>.module.ts    composição: liga cada porta ao adaptador (useFactory)
  index.ts              API pública do módulo
```

- **`application`** não importa NestJS, `pg`, `zod`, `node:*` nem outra biblioteca instalada. Do monorepo, só `@missa/domain`, `@missa/chords` e os tipos públicos de `@missa/api-client`. Sem decorators. Recebe tudo pelo construtor: até três dependências como parâmetros; acima disso, um objeto `<CasoDeUso>Dependencies`.
- **Erros:** o caso de uso lança `ApplicationError(kind, code)` do `kernel`, nunca exceção HTTP. O `ApplicationErrorFilter` traduz para a resposta. Um `kind` novo exige mapeamento em `kernel/api/http-errors.ts` com teste.
- **Relógio e IDs:** portas `Clock` e `Ids`; sem `new Date()` ou `randomUUID()` no caso de uso. Instantes comparados com o que o banco gravou vêm do relógio do banco, pelo repositório, e a porta deve dizer isso.
- **Transação:** o caso de uso a delimita com `Transactions.run`. Repositórios não recebem conexão nem `tx`; a consulta entra na transação aberta.
- **`infrastructure`:** um adaptador por porta, com `@Injectable()` quando o NestJS injeta o construtor dele; o adaptador criado por `useFactory` na composição dispensa. SQL parametrizado. Tipos de linha do banco não saem do adaptador.
- **`api`:** valida a entrada com `zod`, chama o caso de uso e formata a resposta. Sem regra de negócio, sem SQL e sem importar `infrastructure`.
- **Entre módulos:** o caso de uso declara a porta na própria `application` (como `MinistryAuthorization` em eventos). O `*.module.ts` a liga à classe pública do outro módulo, importada do `index.ts`. Referência por ID; sem acessar repositório ou tabela de outro módulo.
- Regras puras vivem em `packages/domain`.
- **Testes:** caso de uso novo ou alterado ganha teste unitário ao lado, com portas falsas em memória (modelo: `events/application/events.test.ts`). As portas falsas do núcleo estão em `kernel/application/fakes.ts`; as de um módulo, no `fakes.ts` da `application` dele, quando mais de um teste as usa. Teste de caracterização (código que já existia) prova que pode falhar com uma mutação no código. SQL, travas, concorrência e respostas HTTP ficam nos testes de `backend/test/`. `pnpm --filter @missa/backend test` roda os testes sem banco; `test:integration`, todos.

### Verificação automática
`pnpm deps:check` (dependency-cruiser) roda na CI e verifica ciclos, as dependências entre pacotes, as APIs públicas dos módulos e as camadas da ADR-018: `application` sem framework nem biblioteca (`backend-application-framework-free`), só para dentro (`backend-application-inward`, `backend-application-shared-core-only`) e, do contrato, só tipos (`backend-application-contract-types-only`); `api` sem `infrastructure` e vice-versa; `chords`, `domain` e `sync` sem I/O (`pure-packages-no-io`); `app-core` sem os adaptadores de `api-client` em execução (`app-core-no-adapter-runtime`); o caso de uso e as telas do afinador sem `@missa/api-client` (`tuner-no-network`, BR26 e BR27). Regra sem verificação automática, como a raiz de composição dos apps, depende de revisão.

## 5. Segurança, privacidade e conteúdo
- Autorização no servidor, por recurso, negando por padrão; toda consulta de dados de ministério é escopada.
- Consultas parametrizadas; segredos fora do código; tokens fora de cache de conteúdo.
- Logs estruturados com request ID, sem tokens, segredos, letras ou cifras.
- Sem dados litúrgicos inventados como reais.

## 6. Contratos, dados e robustez
- OpenAPI é o contrato; mudança incompatível exige ADR.
- Erros padronizados (proposta: RFC 9457 Problem Details), paginação, `If-Match` para concorrência, publicação idempotente.
- Migrations SQL versionadas com `node-pg-migrate`. Mudanças posteriores entram em novas migrations. Use constraints e chaves estrangeiras no banco, UUID e UTC.
- Evite N+1; meça antes de otimizar (RNF03).

## 7. Interface
- WCAG 2.2 AA, leitores de tela, foco visível, alvos de toque adequados.
- Use tokens de design; sem cores ou espaçamentos soltos.
- Trate carregando, vazio, erro, sem permissão e offline.
- `PermissionGate` é apenas UX, nunca controle de acesso.

## 8. Entrega
- Mudanças pequenas; separe refatoração de mudança de comportamento. Conventional Commits.
- Branches e releases seguem o [GIT_FLOW.md](GIT_FLOW.md): pull request para a `develop`; a `main` só recebe release ou hotfix.
- Dependência nova exige justificativa; decisão arquitetural exige ADR em `docs/architecture/`.
- Requisito ambíguo ou pendente: pare e pergunte; não invente.

### Definition of Done
- [ ] Critérios de aceite cumpridos e rastreados (RF/BR/US)
- [ ] Testes escritos antes do código, com evidência de red e green
- [ ] Lint, typecheck, testes e build executados e verdes
- [ ] Limites de dependência respeitados
- [ ] Segurança, acessibilidade e estados de UI revisados quando aplicável
- [ ] Documentação atualizada
- [ ] Relatório com resultados reais, arquivos, limitações e pendências
- [ ] Mobile só é concluído após teste em dispositivo real iOS e Android; offline só após reinício em modo avião
