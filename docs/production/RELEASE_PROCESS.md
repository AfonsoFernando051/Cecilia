# Versionamento, promoção e rollback

[Frente 10 · reavaliação do piloto web e Android em 23/12/2026](PILOT_2026-12-23.md)

[Frente 8 · infraestrutura e preparação de publicação em 22/12/2026](INFRA_RELEASE_2026-12-22.md)

[Frente 3 · recuperação, monitoramento, carga e reversão em 22/12/2026](OPERATIONS_2026-12-22.md)

Este roteiro complementa o [fluxo Git](../development/GIT_FLOW.md). A [CI atual](../../.github/workflows/ci.yml) testa e constrói imagens. O [script de homologação](../../scripts/deploy-homolog.sh) publica manualmente. A [preparação de produção](INFRA_RELEASE_2026-12-22.md) gera configurações e verifica evidências sem publicar. A publicação de produção continua dependendo de autorização e execução separadas.

## Identidade da entrega

Registrar em uma única ficha a tag pretendida, SHA de origem, árvore Git, versão do contrato, última migração, imagens da API e da web por digest, configuração identificada sem valores secretos, número Android, número iOS, evidências e responsável. Manter também a ficha da versão saudável anterior.

- Usar a proposta SemVer do projeto. Mudança incompatível incrementa a versão principal, funcionalidade compatível incrementa a secundária e correção incrementa o último componente. Nenhuma nova tag foi criada nesta preparação.
- A versão `0.37.0` do [OpenAPI](../../backend/openapi.yaml) em `b0d0b57` identifica o contrato. A rota pública continua sob `/api/v1`. A versão comercial e os números de build das lojas são controles separados.
- Conferir o identificador `br.com.cecilia`, assinatura de distribuição e números crescentes de build no artefato efetivo. O [app.json](../../apps/mobile/app.json) em `b0d0b57` declara versão 1.0.0 e build 2 nas duas plataformas. Não aprovar uma release apenas pelo sucesso do `expo export`.

Para coletar referências localmente, sem publicar, executar na raiz do checkout candidato.

~~~sh
git status --short --branch
git rev-parse HEAD
git rev-parse HEAD^{tree}
git tag --points-at HEAD
git ls-files backend/migrations | sort | tail -1
grep -m1 '^  version:' backend/openapi.yaml
~~~

## Processo de promoção proposto

| Etapa | Entrada e ação | Resultado exigido |
|---|---|---|
| 1. Integração | PR para `develop`. Executar a CI da revisão exata. | `verify`, `integration-backend`, Firefox, WebKit e `images` aprovados. Guardar os links da execução e dos testes. |
| 2. Congelar candidato | Checkout limpo do SHA de `develop`. Comparar migrações e contratos com a versão em uso. | Nenhum segredo, dump ou dado local no contexto. Registrar a revisão candidata. |
| 3. Homologar | Quando autorizado, publicar API e web de homologação. Rodar roteiro de [aceite](ACCEPTANCE_TESTS.md), [offline](../development/OFFLINE_ACCEPTANCE.md) e [recuperação](BACKUP_RECOVERY.md). | Evidência por navegador e aparelho. Reproduzir a atualização a partir da versão instalada. Bloquear promoção com falha crítica aberta. |
| 4. Dar versão | Somente a pedido do usuário, PR `develop → main` com merge commit. Comparar a árvore resultante com a candidata, exigir CI verde na revisão final e criar a tag anotada da versão em `main`. | Se o conteúdo mudou, repetir o aceite afetado. Reintegrar o merge em `develop` conforme o fluxo do projeto. |
| 5. Preparar artefatos | Reconstruir a partir da tag com configuração de produção revisada. Assinar artefatos nativos. Garantir que as imagens anteriores continuam disponíveis. | Registrar digests e diferenças de ambiente. Bloquear se o proxy web ainda apontar para homologação. |
| 6. Liberar | Só após autorização de publicação e custo, executar migração compatível, API, web e distribuição gradual dos clientes móveis. | Validar uma etapa antes da próxima. Manter a API compatível com clientes anteriores e links existentes. |
| 7. Observar | Comparar métricas e jornada com a linha de base. Testar as versões nova e anterior do cliente. | Registrar promoção ou reversão, horários, resultado e pendências. |

### Como automatizar sem misturar ambientes

Usar uma fila exclusiva por ambiente e bloquear implantações simultâneas. Não cancelar uma migração em andamento ao receber outra revisão. Separar jobs sem segredos (testes e build) de jobs protegidos (publicação). Não expor credenciais de deploy a código de PR. Usar tokens distintos limitados à aplicação e ao ambiente. Confirmar o custo de runners, armazenamento e builds antes de ativar a automação.

~~~text
PR                 → CI somente
develop aprovada   → candidato imutável → aprovação de homologação → API → sondas → web → aceite
tag em main        → conferir árvore e CI → aprovar produção → cópia conferida → API → sondas
                   → web → validação dos clientes instalados → publicação gradual → observação
falha              → interromper próximas etapas → registrar impacto → escolher reversão ou correção
~~~

Qualquer promoção deve rejeitar tag ausente, SHA diferente do aprovado, ambiente divergente, artefato indisponível ou falta de plano de retorno. As configurações do repositório apontam para homologação. Não executar o script atual com credenciais de produção.

## Migrações e validação

A [API](../../backend/fly.toml) chama [release.sh](../../backend/scripts/release.sh), que aplica migrações antes da troca de tráfego e prefere `DIRECT_DATABASE_URL`. Uma versão anterior ainda em serviço pode acessar o esquema novo. Primeiro acrescentar estruturas compatíveis, depois popular e migrar leituras. Retirar estruturas antigas somente em versão posterior, após confirmar adoção e estratégia de retorno.

Após cada etapa, verificar `/api/v1/health`, `/api/v1/health/ready` e `/api/v1/health/operations`. Conferir login, isolamento entre ministérios, revisão publicada e download com conta sintética autorizada. Validar página pública e links nativos. Interromper se houver novo erro de integridade, acesso indevido, indisponibilidade persistente, duplicação de lembretes ou regressão da cópia offline. Uma resposta 200 isolada não encerra o aceite.

## Reversão por componente

| Componente | Procedimento |
|---|---|
| Web | Recuperar a imagem saudável e conferir o destino interno, parâmetros de build e configuração de execução. Testar a nova navegação e uma aba antiga. Não invalidar todas as cópias locais para corrigir um arquivo estático. |
| API | Confirmar compatibilidade com o esquema atual e os apps instalados. Selecionar uma imagem anterior com configuração coerente. Se for incompatível, preparar correção para a frente em vez de executar migração destrutiva. |
| Banco | Não reverter o banco por rotina. Se houver perda ou corrupção, seguir o [procedimento de desastre](DISASTER_RECOVERY.md) com autorização específica. |
| Mobile | Pausar a distribuição quando possível. Quem já atualizou continua precisando de uma API compatível. Preparar um novo build corretivo com número maior e repetir o aceite. |

O [guia de reversão da Fly](https://docs.fly.io/blueprints/rollback-guide) usa `fly releases --image -a <app>` para identificar imagem anterior e `fly deploy --image <referência>` para republicar. Em uma intervenção autorizada, declarar também o app e arquivo de configuração corretos. Conferir no [CLI](https://docs.fly.io/flyctl/cmd/fly_deploy) o tratamento de `release_command` antes de executar. Reaplicar uma imagem antiga pode acionar o migrador antigo. A opção `--skip-release-command` só cabe com compatibilidade comprovada e decisão registrada. A imagem anterior não restaura automaticamente segredos, configuração ou banco. Não houve implantação ou reversão nesta preparação.

## Simulação automática sem credenciais

O [gerador de plano](automation/plan.mjs) recebe a ficha por entrada padrão e produz apenas JSON. Não executa comandos de implantação, não consulta contas, não modifica dados e não habilita o GitHub Actions. Para ensaiar o bloqueio e as duas sequências, execute na raiz

~~~sh
node --test docs/production/automation/plan.test.mjs
node docs/production/automation/plan.mjs < docs/production/automation/example.json
~~~

O [exemplo](automation/example.json) tem identificadores fictícios e deve sair com código 1. Para obter um plano realista de ensaio, prepare uma cópia local da ficha sem segredos. Use `environment` igual a `staging` ou `production` e `mode` igual a `promote` ou `rollback`. Informe a revisão candidata completa e os quatro digests. Congele `current` como a dupla saudável anterior à promoção e `candidate` como a dupla nova. Não inverta os campos ao simular a reversão.

A equipe confirma separadamente CI da revisão (`ci`), cópia restaurável (`backup`), compatibilidade das versões intermediárias com o banco e clientes (`compatible`) e decisão de quem autoriza (`approved`). Os quatro valores só aceitam `true` para liberar a simulação. A ferramenta valida declarações, não comprova evidências externas. O resultado com `dryRun` não é autorização de publicação. Nenhuma reversão automática do banco é gerada.
