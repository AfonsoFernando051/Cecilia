# Checkpoint visual da etapa E1

A implementação foi retomada a partir de `bdc1467`. A sessão anterior entregou as bibliotecas de cifras, tokens, domínio, sincronização e cliente de dados com adaptador em memória. A mudança local para o prefixo CSS `--mm-*` foi preservada.

## Prévia implementada

- Web em `apps/web`. Next.js App Router, Tailwind, botão adaptado do shadcn/ui e diálogo Radix com foco gerenciado. A rota `/design-system` reúne a cifra, a troca de tema e exemplos de formulário e de estado offline.
- Mobile em `apps/mobile`. Expo Router, controles React Native, áreas seguras, seleção do tema e do tom da prévia. A leitura de cifra anuncia cada linha com seus acordes e trechos de letra.
- As duas telas usam os mesmos tokens azul-marinho e dourado e o mesmo motor ChordPro. Inter e Source Serif 4 são distribuídas com os aplicativos. A demonstração usa uma letra fictícia.
- O lockfile registra as dependências instaladas. A CI executa os testes de componente web além dos testes com cobertura dos pacotes compartilhados.

## Validação

Os testes de componente reproduzem a falta da transposição e do diálogo antes de exercitar a implementação. O Playwright verifica os temas claro e escuro, a ausência de rolagem horizontal e a transposição nas larguras de 360, 390, 768, 1024 e 1440 px. O axe analisa a tela em cada configuração. A validação nativa deste recorte é a exportação dos bundles Android e iOS.

- `pnpm verify` passou com 22 tarefas e 279 testes Vitest. O build web e a exportação Expo para Android e iOS foram concluídos.
- `pnpm test:e2e` passou com 10 cenários em Chromium, sem violações nas verificações automatizadas do axe. Foram geradas capturas de 390 e 1440 px nos dois temas.

## Atualização: design do handoff e jornada web

- O design do handoff (verde e dourado, Inter e JetBrains Mono) substituiu a prévia anterior em web e mobile. Os artboards de referência não foram recebidos, portanto não houve comparação tela a tela.
- A web cobre a jornada principal e as demais telas com dados simulados em memória. Downloads e publicações somem ao recarregar.
- `pnpm turbo run lint typecheck test test:coverage build` passou com 31 tarefas; `pnpm test:e2e` passou com 17 cenários em Chromium, com axe, nas larguras de 360 a 1440 px.
- O mobile continua apenas com a prévia do design system, exportada para Android e iOS e não testada em aparelho.

## Atualização de 01/12/2026: jornada mobile

- `packages/app-core` passou a concentrar a lógica de aplicação usada por web e mobile ([ADR-007](../architecture/ARCHITECTURE.md)).
- O app Expo cobre a jornada principal e as demais telas com dados simulados em memória. A prévia do design system no mobile foi substituída pelo app.
- `pnpm turbo run lint typecheck test test:coverage build` passou com 37 tarefas: 93 testes no `app-core`, 122 na web e 79 no mobile, além dos pacotes. Os bundles Android e iOS foram exportados.
- `pnpm test:e2e` passou com 17 cenários. Os testes passaram a fixar o relógio do navegador, porque os dados fictícios têm datas de novembro e dezembro de 2026.
- Não houve execução em aparelho nem emulador: o AVD local aponta para uma imagem de sistema que não está instalada.

## Atualização de 01/12/2026: edição de evento

- Web e mobile editam título, data, horário, fuso e local de eventos agendados, com dados simulados (RF10).
- O tipo não muda depois de criado, porque define a estrutura do repertório. Evento cancelado não é editável. Essas duas regras foram adotadas na implementação e aguardam confirmação.
- A edição usa a versão do evento (equivalente a `If-Match`): uma mudança feita em outro lugar gera conflito, com opção de recarregar.
- Uma cópia já baixada mantém o título anterior até um novo download, porque a revisão publicada não muda.
- `pnpm turbo run lint typecheck test test:coverage build` passou com 37 tarefas: 111 testes no `app-core`, 131 na web e 90 no mobile, além dos pacotes. `pnpm test:e2e` passou com 17 cenários, incluindo a edição.

## Atualização de 01/12/2026: nova versão de cifra

- Quem enviou uma música publicada propõe uma nova versão em web e mobile, com dados simulados (RF07, BR06). Decisão do usuário: só o autor propõe.
- A proposta fica pendente. A versão publicada continua em uso, e a proposta só aparece para o autor e para moderadores. O servidor simulado recusa colocá-la em repertório e impede que outros usuários a leiam pelo identificador.
- Regras adotadas na implementação, a confirmar: uma proposta por vez em cada música, e músicas do acervo inicial, sem autor registrado, não recebem propostas. Na demonstração, a música "Luz da Manhã" tem a Ana como autora.
- Não existe a moderação que aprova ou recusa a proposta, então ela permanece em análise.
- `pnpm turbo run lint typecheck test test:coverage build` passou com 37 tarefas: 124 testes no `app-core`, 140 na web, 99 no mobile e 66 no domínio, além dos pacotes. `pnpm test:e2e` passou com 17 cenários, incluindo a proposta.

## Atualização de 05/12/2026: moderação, recuperação de senha e datas de demonstração

- Moderação simulada em web e mobile, visível só para moderadores globais (na demonstração, Carla). Aprovar exige a referência da autorização e a confirmação de que ela cobre exibição, distribuição e uso offline (BR05). Recusar exige motivo, que o autor vê. Cada decisão entra num histórico (RF08, RF09, RF25).
- Qualquer pessoa denuncia uma música publicada, uma vez enquanto a denúncia estiver aberta. O moderador arquiva ou retira; música retirada sai das buscas e dos downloads.
- Decisões adotadas na implementação, a confirmar: moderação dentro do próprio app; moderador não é impedido de analisar o próprio envio; música recusada não recebe nova versão, precisa de novo envio.
- Recuperação de senha simulada também no mobile.
- Eventos e convites de demonstração avançam em semanas inteiras para ficar adiante do dia atual. O calendário litúrgico fictício continua em novembro e dezembro de 2026: fora dele, o app informa que não há dados.
- O código de convite passou a ser um segredo próprio, mostrado só na criação (BR13). A lista identifica convites por papel e validade.
- Corrigido: na web, trocar de conta pelas ferramentas do protótipo deixava nome e ministérios da conta anterior em partes que continuavam na tela. Um teste de navegador confere que mudanças de uma conta aparecem em outra (DEM-026).

## Atualização de 05/12/2026: membros e convites no backend

- A API expõe detalhes do ministério, troca de papel e de capacidades, remoção de membro e convites (DEM-013). Regras de último administrador e de uso do convite vêm de `packages/domain`.
- O código do convite é aleatório, devolvido só na criação e guardado como SHA-256 (BR13).
- Mudanças de um mesmo ministério entram em fila por trava no banco. Sem a trava, os dois testes de corrida falham.
- `pnpm --filter @missa/backend test:integration` passou com 26 testes em PostgreSQL 17.7. A CI usa PostgreSQL 18.
- Os aplicativos continuam no mock: a ligação depende do provedor de identidade (DEM-010, DEM-011).

## Atualização de 05/12/2026: eventos no backend

- A API cria, lista, consulta, edita e cancela eventos (RF10), com permissão `manage_events` para mudar e associação ativa para ler.
- A edição exige `If-Match`; versão desatualizada responde 412 e, entre edições simultâneas, só uma é aplicada. Cancelamento é definitivo e repetir não muda nada.
- O módulo de eventos consulta permissões pela interface pública do módulo de ministérios; uma regra de `dependency-cruiser` impede importar arquivos internos de outro módulo do backend.
- O campo de região litúrgica do modelo de dados não foi criado: a região inicial depende da DEM-005.
- A listagem devolve todos os eventos do ministério; paginação por período fica para quando houver histórico.
- `pnpm --filter @missa/backend test:integration` passou com 37 testes em PostgreSQL 17.7.

## Atualização de 05/12/2026: catálogo no backend

- A API persiste músicas e versões (DEM-014): envio, proposta de nova versão, busca, leitura e denúncia. A moderação ainda não está na API, então nada é publicado por ela.
- A busca ignora maiúsculas e acentos com a mesma regra do app (`packages/domain`) e usa a extensão `pg_trgm`.
- O ChordPro e o tom são validados no servidor com `packages/chords`. O backend passou a depender desse pacote interno.
- Aprovar passa a exigir, no domínio, a confirmação de que a autorização cobre exibição, distribuição e uso offline (BR05).
- `pnpm --filter @missa/backend test:integration` passou com 49 testes em PostgreSQL 17.7.

## Atualização de 05/12/2026: moderação no backend

- A API faz a fila, a decisão, a retirada, o arquivamento de denúncias e o histórico (DEM-015), só para moderadores globais. A promoção a moderador é feita no banco.
- Aprovar grava a referência da autorização em `rights_records`. Escopo, território e validade foram modelados depois, na DEM-004 (ADR-014, 06/12/2026).
- Decisões simultâneas sobre a mesma música entram em fila; só uma é aplicada.
- `pnpm --filter @missa/backend test:integration` passou com 60 testes em PostgreSQL 17.7.

## Atualização de 05/12/2026: repertórios no backend

- A API grava o rascunho do repertório e publica revisões (DEM-016). O rascunho usa `If-Match`; a publicação usa `Idempotency-Key`.
- Só entra conteúdo publicado. Um item já presente continua no rascunho se a música for retirada depois, para a pessoa poder removê-lo ou reordenar.
- Regra adotada na implementação, a confirmar: o repertório de um evento cancelado ainda pode ser editado, como no app.
- `pnpm --filter @missa/backend test:integration` passou com 73 testes em PostgreSQL 17.7; sem a trava do repertório, os três testes de corrida falham.

## Atualização de 05/12/2026: pacote offline no backend

- A API entrega a revisão publicada com o conteúdo e o SHA-256 de cada versão (DEM-019). O app simulado usa outro hash, então a integração precisa trocar o verificador (DEM-021).
- A validade do conteúdo offline não é informada: a política depende da DEM-006.
- `pnpm --filter @missa/backend test:integration` passou com 78 testes em PostgreSQL 17.7.

## Atualização de 05/12/2026: registro de requisições e prontidão

- Cada requisição ganha um ID e uma linha JSON sem URL recebida, cabeçalhos, corpo ou conteúdo (DEM-023, parcial).
- `/api/v1/health/ready` responde 503 sem banco, separado de `/api/v1/health` (DEM-012, parcial).
- `pnpm --filter @missa/backend test:integration` passou com 85 testes em PostgreSQL 17.7.

## Atualização de 05/12/2026: sugestões por momento

- `GET /api/v1/liturgy/suggestions` devolve até cinco músicas publicadas para o momento, com a regra do domínio (DEM-018, parcial). Tempo e celebração não entram: não há fonte litúrgica.
- A rota recebe data e momento, como os apps já pedem, em vez do identificador do evento previsto antes.
- `pnpm --filter @missa/backend test:integration` passou com 89 testes em PostgreSQL 17.7.

## Próxima entrega

Pendências: validação em dispositivos Android e iOS, integração dos apps com a API NestJS e offline real após reinício.
