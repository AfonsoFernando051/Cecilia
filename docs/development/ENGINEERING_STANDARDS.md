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
- Fixtures usam músicas e dados fictícios; nunca letras protegidas nem dados litúrgicos apresentados como reais.

### Casos obrigatórios por área
| Área | Casos mínimos | Origem |
|---|---|---|
| Transposição | C/G, F#m7, Bb9, G7M, baixo invertido, ida e volta de 12 semitons, letra intacta, ChordPro malformado | ADR-003, RF18 |
| Autorização | acesso cruzado entre ministérios, capacidade revogada, último administrador | RNF01, BR02, BR03 |
| Convites | válido uma única vez, expirado, revogado | RF03, BR13 |
| Repertório | ordem, repetição, tom por item, tom pessoal, revisão publicada imutável, concorrência | RF14–16, RF19, BR06, BR10 |
| Offline | download interrompido, hash inválido, troca atômica, cópia anterior preservada, logout limpa dados | ADR-004, RF20–23 |
| Liturgia | Advento, Quaresma, Páscoa, solenidades, transferências, ausência de sugestão | ADR-005, BR08, BR09, BR15 |

### Ferramentas (proposta)
- Pacotes TS e web: Vitest, Testing Library, Playwright para E2E.
- Mobile: Jest com `jest-expo`, React Native Testing Library; E2E a decidir.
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
- Backend TypeScript: valide entradas HTTP em execução, use injeção por construtor e mantenha o acesso ao banco nas fronteiras do módulo.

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

### Monorepo TypeScript (dependências permitidas)
| Origem | Pode depender de |
|---|---|
| `packages/chords` | nenhum pacote interno |
| `packages/design-tokens` | nenhum pacote interno |
| `packages/domain` | `chords` |
| `packages/api-client` | `domain` |
| `packages/sync` | `domain` |
| `packages/app-core` | `chords`, `domain`, `api-client`, `design-tokens`, `sync` (ADR-007) |
| `apps/web`, `apps/mobile` | qualquer pacote |
| `backend/` | pacotes compartilhados |

- Apps e backend se comunicam pelo contrato HTTP. Pacotes compartilhados desconhecem os aplicativos e o servidor. Web e mobile não se importam.
- `chords`, `domain` e `sync` não conhecem React, Next.js, Expo, DOM ou armazenamento concreto. Adaptadores (Dexie, SQLite) ficam nos apps.
- `app-core` usa React e TanStack Query, mas nenhuma API de plataforma; o que muda entre web e mobile entra por `PlatformServices`.
- API pública declarada em `exports` do `package.json`.

### Backend (monólito modular, ADR-002)
- Módulos: identity, ministries, catalog, moderation, events, setlists, liturgy, sync, entitlements.
- Camadas por módulo: `api` (controllers, DTOs) → `application` (casos de uso, portas) → `domain`. `infrastructure` implementa as portas.
- Regras puras vivem em `packages/domain`. Controllers NestJS validam a entrada e chamam o caso de uso. Tipos de persistência ficam na fronteira do banco.
- Entre módulos: somente interface pública de aplicação ou evento de domínio; referência por ID; sem acessar repositório ou tabela de outro módulo.
- Controllers sem regra de negócio. Transação delimitada no caso de uso.

### Verificação automática
A CI verifica as regras de import e ciclos no TypeScript. Regra sem verificação automática depende de revisão.

## 5. Segurança, privacidade e conteúdo
- Autorização no servidor, por recurso, negando por padrão; toda consulta de dados de ministério é escopada.
- Consultas parametrizadas; segredos fora do código; tokens fora de cache de conteúdo.
- Logs estruturados com request ID, sem tokens, segredos, letras ou cifras.
- Sem scraping, letras protegidas ou dados litúrgicos inventados como reais.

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
