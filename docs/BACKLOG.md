# Backlog — Missa Música

Atualizado em 05/12/2026. Use este arquivo para acompanhar as demandas. O [roadmap](development/ROADMAP.md) define as etapas e os [requisitos](product/REQUIREMENTS.md) definem o comportamento esperado.

## Como manter

- Use um ID global `DEM-n` por demanda. Escolha uma área responsável entre Produto, Web, Mobile, Backend e Transversal.
- Priorize por **P0** para fundação e bloqueios de lançamento, **P1** para jornadas do MVP, **P2** para qualidade e **P3** para expansão.
- Mova cada demanda entre **Aberta**, **Em andamento**, **Bloqueada** e **Feita**. Ao fechar, registre a evidência e a validação na tabela de feitas. Para bugs, inclua ambiente, passos, resultado observado e esperado. Classifique a severidade de S0, perda de dados ou acesso indevido, a S3, impacto visual ou secundário.
- Registre o alcance da evidência. Uma regra de domínio, um mock, uma API persistente e uma jornada validada em aparelho são entregas diferentes.

## O que existe hoje

| Área | Entregue | Alcance atual |
|---|---|---|
| Engenharia | pnpm, Turborepo, lint, tipos, testes, CI e regras de import | [Workspace](../pnpm-workspace.yaml) e [CI](../.github/workflows/ci.yml) |
| Web e mobile | Prévia do design system com temas, componentes iniciais e cifra fictícia transponível | [Checkpoint E1](development/E1_CHECKPOINT.md). Web validada em Chromium. Mobile exportado para Android e iOS. |
| Domínio | Parser ChordPro, conversão de cifra com acordes sobre a letra, transposição, capacidades, convites, estrutura litúrgica, rascunho, revisão, sugestões e máquina de download | [Pacotes compartilhados](../packages). Regras testadas e cliente com adaptador em memória. |
| API e banco | Liveness, contas e sessões próprias, ministérios, membros, papéis, convites, eventos, catálogo, moderação, repertórios e pacote offline | [Backend](../backend/README.md) com PostgreSQL e teste HTTP. No modo real os apps ligam só a identidade; o resto usa o mock na demonstração. |

## Demandas em aberto

### Produto e lançamento

| ID | Prioridade | Status | Demanda e critério de aceite | Referência |
|---|---|---|---|---|
| DEM-004 | P0 | Em andamento | Definir licenças do catálogo. Documentar evidência, escopo de exibição, distribuição, território, expiração e permissão de cópia offline. Modelo decidido em 05/12/2026 ([decisões](product/DECISIONS.md)): começar por obras originais de autores parceiros, com autorização escrita e cada uso registrado por versão. Faltam as primeiras autorizações e o registro desses campos no sistema. | E0 · RF08–09 · BR05, BR12 |
| DEM-005 | P0 | Em andamento | Escolher fonte litúrgica autorizada e região inicial. Documentar versão da fonte, revisão editorial e tratamento de transferências e solenidades locais. Referência editorial escolhida em 05/12/2026 ([decisões](product/DECISIONS.md)): Diretório da Liturgia da CNBB, rito romano, uma diocese piloto. Faltam confirmar a reutilização com a CNBB, escolher a diocese e confirmar a fonte local. | E0 · RF12 · BR15 |
| DEM-006 | P0 | Em andamento | Aprovar política de validade offline, revogação, retenção e exclusão de conta. Demonstrar o impacto em cache e dados privados. Validade, revogação e exclusão definidas em 05/12/2026 ([decisões](product/DECISIONS.md)). Faltam finalidade e prazos de retenção (auditoria e backups), o tratamento de atribuição e evidências, e a demonstração no cache. | E0/E7 · RF23, RF26 · BR12 |
| DEM-007 | P2 | Aberta | Definir o piloto e os critérios de lançamento. Selecionar ministérios e medir tempo de preparo e abertura offline no fluxo completo. | E0/E8 · [PRD](product/PRD.md) |

### Web e mobile

| ID | Área | Prioridade | Status | Demanda e critério de aceite | Referência |
|---|---|---|---|---|---|
| DEM-008 | Web | P1 | Feita | Protótipo web ligado, com dados simulados: login fictício, onboarding, painel, eventos, repertório, publicação, download, modo músico, calendário, biblioteca, editor, ministério, perfil e planos, com estados de erro, permissão e vazio. Evidência: 142 testes de componente e 17 cenários Playwright com axe em 30/11/2026 ([checkpoint](development/E1_CHECKPOINT.md)). Não há persistência nem API real. |
| DEM-009 | Mobile | P1 | Em andamento | Jornada ligada no Expo com dados simulados: acesso, onboarding, abas, eventos, repertório, publicação, download, modo músico, biblioteca, editor, ministério, perfil, calendário e planos. Evidência: 79 testes com React Native Testing Library e export dos bundles Android e iOS em 01/12/2026. Falta executar em Android e iOS (emulador local sem imagem de sistema), conferir áreas seguras, leitores de tela e o Intl do Hermes. | E1 · US01–05 · RNF05–06 |
| DEM-010 | Transversal | P1 | Em andamento | Integrar sessão e ministérios à API. Entrar, renovar a sessão, sair, criar e alternar ministérios nos dois apps. Verificar isolamento entre contas. Depende de DEM-008, DEM-009 e DEM-011. Em andamento: no modo real, web e mobile cadastram, entram, renovam, saem e recuperam a senha pela API ([ADR-009](architecture/ARCHITECTURE.md)). Faltam os ministérios nos apps e a execução em aparelho. | E2 · RF01–02 · [OpenAPI](../backend/openapi.yaml) |
| DEM-030 | Transversal | P2 | Em andamento | Adicionar cadastro e entrada com Google no app Android e iOS após a conclusão da autenticação própria (DEM-011). O primeiro acesso válido cria uma conta quando o e-mail está livre, os próximos acessos reencontram a conta pelo identificador Google, e o app usa a sessão própria da API. Para e-mail já cadastrado, orientar a pessoa a usar o método de acesso existente. Aceite: validar credenciais no backend, tratar cancelamento e falhas em pt-BR, preservar o acesso por senha e verificar cadastro, retorno à mesma conta, renovação e logout em Android e iOS. Depende de credenciais OAuth e builds configurados para homologação. Em andamento: código do app e do backend pronto ([ADR-012](architecture/ARCHITECTURE.md)). Evidência de 05/12/2026: [testes HTTP em PostgreSQL](../backend/test/google-sign-in.integration.test.ts) com chaves de teste no lugar das do Google (primeiro acesso, retorno, acessos simultâneos, colisão de e-mail, credenciais inválidas, renovação, logout e recuperação), [testes das telas](../apps/mobile/src/features/auth/google-button.test.tsx) com a biblioteca nativa simulada, export dos bundles e prebuild com autolinking nas duas plataformas. Falta, em aparelho Android e iOS: compilar o build nativo, entrar com uma conta Google real e conferir a [lista de validação](development/GOOGLE_SIGN_IN.md). Dependem de escolher o package e o bundle identifier e de criar as credenciais OAuth. | E2 · RF01 · RNF01 · [ADR-009](architecture/ARCHITECTURE.md) |
| DEM-021 | Transversal | P1 | Aberta | Entregar downloads reais e modo músico offline. Baixar revisão, fechar o app, ativar modo avião, reabrir, navegar e transpor. Na reconexão, falha de atualização preserva a última revisão válida. Aceite da [política de 05/12/2026](product/DECISIONS.md): abrir um repertório válido em modo avião, bloquear um vencido e confirmar que a reconexão remove o acesso revogado. O app real precisa abrir sem rede com a identidade guardada. Depende de DEM-006, DEM-016 e DEM-019. | E6 · RF17–23 · ADR-004 |
| DEM-025 | Transversal | P1 | Em andamento | Entregar biblioteca e editor ChordPro acessíveis em web e mobile. Buscar, filtrar, conferir a prévia e submeter uma nova versão para revisão. Depende de DEM-014 e DEM-015 para dados reais. Em andamento: biblioteca, leitura e envio simulado prontos na web; também pronto no mobile. Quem enviou uma música publicada propõe nova versão em web e mobile, com dados simulados; a proposta fica pendente e não entra em repertório nem download. A moderação simulada aprova ou recusa (DEM-015). | E1/E3 · RF05–09 |
| DEM-026 | Transversal | P1 | Em andamento | Completar telas de gestão de ministério e eventos. Convidar músico, alterar papel, editar ou cancelar evento e conferir a ação em outra conta. Dados reais dependem de DEM-010. Em andamento: membros, papéis, convites e criação, edição e cancelamento de evento prontos na web e no mobile, com dados simulados. Na web, um teste de navegador confere que a mudança de uma conta aparece em outra, com dados simulados. Faltam dados reais. | E1/E2/E4 · RF02–04, RF10 |
| DEM-029 | Transversal | P2 | Em andamento | Importar cifra de PDF para o editor. Ler um PDF com texto, converter os acordes da linha de cima da letra em ChordPro e preencher a cifra e o tom. Permitir desfazer e manter o envio pela declaração de autorização e pela moderação. Em andamento: conversão em `chords`, estado e mensagens em `app-core` e importação na web feitos. Evidência em 05/12/2026: 38 testes da conversão, 10 do hook, 10 da web com PDFs reais lidos pelo pdf.js e 3 cenários Playwright com axe. O mobile aguarda a decisão do ADR-008. | E3 · RF07–08 · [ADR-008](architecture/ARCHITECTURE.md) |
| DEM-024 | Transversal | P2 | Aberta | Validar a jornada em aparelhos Android e iOS e navegadores de referência. Conferir acessibilidade, orientação, desempenho, offline e erros antes do piloto. Depende de DEM-021. | E8 · RNF03, RNF05–06, RNF11 |
| DEM-027 | Transversal | P2 | Aberta | Integrar perfil e planos. Consultar plano ativo, encerrar sessão e iniciar solicitação de exclusão. Depende de DEM-010, DEM-020 e DEM-022. | E7 · RF01, RF24, RF26 |

### Backend e dados

| ID | Prioridade | Status | Demanda e critério de aceite | Referência |
|---|---|---|---|---|
| DEM-012 | P0 | Em andamento | Preparar ambiente de homologação. Automatizar deploy e migrations, separar liveness de readiness e testar restauração de backup. Em andamento: vida e prontidão separadas. Faltam deploy automatizado e teste de restauração, que dependem de escolher a hospedagem. | E2/E7 · RNF04, RNF08–09 |
| DEM-017 | P1 | Bloqueada | Importar calendário litúrgico com data local, região e versão da fonte. Testar celebrações e transferências conforme dados aprovados. Depende de DEM-005. | E5 · RF12 · BR08, BR15 |
| DEM-018 | P1 | Em andamento | Servir sugestões por momento e contexto. Retornar opções publicadas com motivo e preservar busca manual quando não houver sugestões. Dados reais dependem de DEM-017. Em andamento: API sugere por momento músicas publicadas, com o motivo, e responde vazio quando não há. Tempo e celebração dependem da DEM-017. | E5 · RF13 · BR09 |
| DEM-032 | P3 | Aberta | Remover a coluna `ministries.community`, que a API não lê nem grava desde a DEM-031. Antes, decidir se os valores antigos precisam ser exportados ou guardados e confirmar que nenhuma versão anterior do backend voltará a ser usada. Aceite: migração que remove a coluna, aplicada depois de backup verificado. |
| DEM-020 | P1 | Aberta | Implementar solicitação de exclusão, privacidade e limpeza de dados locais no logout. Validar política e retenção definidas em DEM-006. As sessões já podem ser revogadas por conta no servidor, o que a exclusão vai usar. | E7 · RF23, RF26 · RNF02 |
| DEM-022 | P2 | Aberta | Modelar direitos free e premium na API. Validar acesso por plano, preservando funcionalidades essenciais no gratuito. Preços, limites e cobrança dependem de decisão comercial. | E7 · RF24 · BR14 |
| DEM-023 | P2 | Em andamento | Instrumentar métricas, logs com ID de requisição e alertas. Testar ausência de tokens e conteúdo musical nos logs. Em andamento: ID por requisição e log estruturado sem dados sensíveis, testados. Faltam métricas e alertas, que dependem do ambiente (DEM-012). | E7 · RNF08 |

## Demandas feitas

| ID | Área | Prioridade | Status | Entrega e evidência |
|---|---|---|---|---|
| DEM-033 | Transversal | P2 | Feita | Locais de eventos reutilizáveis por ministério ([ADR-011](architecture/ARCHITECTURE.md)): o campo "Local" sugere os já usados, ignorando caixa e acentos, e aceita um novo, gravado junto com o evento. Entregue na API, no mock, na web e no mobile. Testes HTTP em PostgreSQL cobrem criação, reutilização, busca sem acentos, gravação simultânea, isolamento entre ministérios e [eventos anteriores à migração](../backend/test/locations-compatibility.integration.test.ts); [demais casos](../backend/test/locations.integration.test.ts). Os apps ainda usam o mock para eventos (DEM-010). Não validado em aparelho. |
| DEM-031 | Transversal | P1 | Feita | Ministério como única unidade de organização ([ADR-010](architecture/ARCHITECTURE.md)): o campo "Comunidade" saiu do domínio, da API, do OpenAPI, dos mocks e das telas web e mobile. Registros antigos continuam acessíveis, com membros, permissões, convites, eventos e repertórios, conferidos num teste que atualiza o banco com dados gravados antes. [Teste](../backend/test/ministry-compatibility.integration.test.ts). Não validado em aparelho. A coluna do banco permanece (DEM-032). |
| DEM-011 | Backend | P0 | Feita | Autenticação própria no backend, por decisão de 05/12/2026 ([ADR-009](architecture/ARCHITECTURE.md)), no lugar do provedor externo: cadastro, login, renovação com rotação, logout, recuperação de senha, cookies com CSRF na web e armazenamento seguro no app, limite de tentativas. Testes HTTP em PostgreSQL e jornada no navegador no modo real. Não validados: entrega real por SMTP, aparelho Android ou iOS e ambiente publicado (DEM-012). |
| DEM-013 | Backend | P1 | Feita | Detalhes do ministério, troca de papel e de capacidades, remoção de membro e convites de uso único com código guardado como hash. Testes HTTP em PostgreSQL 17 cobrem uso único, expiração, revogação, acesso cruzado, corridas e preservação do último administrador. Os apps ainda usam o mock (DEM-010). [Rotas](../backend/README.md), [contrato](../backend/openapi.yaml) e [testes](../backend/test/membership.integration.test.ts). |
| DEM-014 | Backend | P1 | Feita | Catálogo persistido: envio com primeira versão pendente, proposta de nova versão pelo autor, busca por título e artista sem acentos com filtros de momento e tempo, visibilidade do conteúdo pendente (BR04), ChordPro validado e denúncia. Versões não são alteradas nem apagadas pela API. Testes HTTP em PostgreSQL 17. Publicação depende da moderação (DEM-015) e conteúdo real, da DEM-004. [Testes](../backend/test/catalog.integration.test.ts). |
| DEM-015 | Backend | P1 | Feita | Moderação persistida: fila, caso, aprovação com referência da autorização e confirmação de cobertura, recusa com motivo, retirada, arquivamento de denúncias e auditoria, só para moderadores globais. Conteúdo retirado não é entregue pela API de versões; o manifesto offline (DEM-019) precisa manter a mesma regra. Publicação de conteúdo real depende da DEM-004. [Testes](../backend/test/moderation.integration.test.ts). |
| DEM-016 | Backend | P1 | Feita | Eventos e repertórios persistidos: ordem, repetição, tom por item, edição com If-Match, disputa entre gravações, publicação idempotente e revisões imutáveis. Testes HTTP em PostgreSQL 17, inclusive as corridas. [Testes](../backend/test/setlists.integration.test.ts). |
| DEM-019 | Backend | P1 | Feita | Pacote offline da revisão publicada: manifesto, conteúdo e SHA-256 por item, só para membros ativos, sem músicas retiradas. A validade offline (DEM-006) ainda não é informada. Os apps precisam verificar SHA-256 ao integrar (DEM-021). [Testes](../backend/test/offline.integration.test.ts). |
| DEM-028 | Transversal | P1 | Feita | Design do handoff aplicado: tokens verde e dourado, Inter e JetBrains Mono, cifra por palavra, controle de tom, barra inferior e modo músico com tema próprio. Validado por testes de tokens, componentes, jornada Playwright com axe e export Expo. Sem comparação com artboards, ainda não recebidos. [Design system](design/DESIGN_SYSTEM.md). |
| DEM-001 | Transversal | P0 | Feita | Estrutura do monorepo, testes dos pacotes de domínio, cifras, cliente mock e sincronização. Evidência no [plano E1](development/E1_PLAN.md) e nos [pacotes](../packages). |
| DEM-002 | Transversal | P1 | Feita | Primeiro recorte do design system em Next.js e Expo. O [checkpoint E1](development/E1_CHECKPOINT.md) registra os testes, builds e limites. |
| DEM-003 | Backend | P0 | Feita | Bootstrap NestJS, migration, identificação e criação/listagem de ministérios no commit `5e90670`. Os oito testes HTTP passaram em PostgreSQL. [Contrato](../backend/openapi.yaml), [migration](../backend/migrations/1796083200000_identity-and-ministries.sql) e [testes HTTP](../backend/test/api.integration.test.ts). |

## Modelo de demanda

```markdown
### DEM-<próximo número> — <título acionável>

**Área** … · **Tipo** … · **Prioridade** P… · **Status** …

- Origem e referência ao requisito ou à etapa
- Evidência com link e indicação de validação em código, teste ou ambiente
- Critério de aceite verificável
- Dependências e decisões pendentes
```
