# Frente 8 · infraestrutura e automação de publicação

**22/12/2026 · base b0d0b57 do PR #136 · produção ainda não provisionada.** O fluxo existente da Fly foi mantido. Não criamos contas, máquinas, domínios, bancos, tokens ou tags. Não houve deploy, envio de e-mail, publicação de imagens ou contratação de serviços. Os testes gratuitos não demonstram que manter uma instalação pública será gratuito.

## Inventário verificado

Na conta Fly consultada havia apenas dois apps do Cecília, ambos de homologação. Valores observados nesta rodada, sem garantia de que as imagens correspondam ao SHA da develop.

| Componente | Verificação | Digest observado |
| --- | --- | --- |
| Web | IPv4 e IPv6 públicos, check HTTP passando, configuração Android presente | `sha256:3f4de1da219acc6ae8ccae71204cd55d4a9657dd2f2d0ec920027657f31ca367` |
| API | Nenhum IP público listado, check ready passando | `sha256:4e5a6c7a4a7f0fa26712a5328e4a049105d6d50343978024e98da54f27e03003` |

A lista de nomes de segredos da API inclui banco, assinatura, SMTP, remetente, Google, Spotify, YouTube, FCM e Web Push. Não lemos os valores. A presença dos nomes não comprova entrega nem rotação. Não copiar credenciais da homologação.

O histórico da API foi consultado em transação somente leitura com rollback. Comparamos `SELECT name FROM pgmigrations ORDER BY id` com os nomes dos arquivos SQL ordenados, sem extensão. Foram 44 de cada lado, na mesma ordem, nenhuma ausência ou entrada extra. Essa consulta não compara o conteúdo do SQL já executado. Conferir a compatibilidade das alterações antes de cada promoção.

## Homologação

A rotina [deploy-homolog.sh](../../scripts/deploy-homolog.sh) continua manual. Agora explicita o app de cada etapa, preserva a API sem IP público e consulta os checks da Fly entre a API e a web. Se faltar uma máquina na resposta, apenas a listagem do provedor pode revelar isso. A verificação exige uma resposta não vazia e pelo menos um check ready em cada máquina listada, com todos os checks ready passando. Em caso de falha, a web não é publicada. A API pode já ter sido atualizada. Não refazer migrações sem revisar seu estado.

A [sonda](../../tooling/release/smoke.mjs) também pode ser executada sem deploy, na raiz, com Node 22. Os comandos abaixo apenas consultam o ambiente.

```sh
set -eo pipefail
fly checks list --app cecilia-api-homolog --json | node tooling/release/ready.mjs
node tooling/release/smoke.mjs https://cecilia-homolog.fly.dev
```

Os dois comandos passaram. A sonda recusa redirecionamentos e interrompe no primeiro erro. Limite de 10 segundos por chamada. Verifica o título da página de exclusão, JSON com status ok em vida, prontidão e operação, e 404 nas duas rotas públicas de métricas. Se o título mudar, rever o teste. Não autentica usuários nem verifica a entrega de mensagens. Falha após a publicação interrompe o script e exige avaliar a [reversão](RELEASE_PROCESS.md). Não há rollback automático do banco.

## Preparar produção sem publicar

O [preparador](../../scripts/prepare-production.sh) gera somente JSON local. Requer Bash, Git, jq, Node 22, GitHub CLI autenticada para leitura e um checkout isolado da tag. Para validar TOML, usar a CLI da Fly localmente. Não usar segredos na ficha, em argumentos de build ou no Git.

1. Seguir o [fluxo Git](../development/GIT_FLOW.md). Somente após autorização de release, usar uma tag anotada vX.Y.Z da main. Atualizar as referências de origin/main e tags em checkout confiável. Conferir procedência da tag, árvore homologada e SHA antes de preparar. O script não baixa branches, não assina tags e não verifica assinaturas.
2. Copiar [a ficha de exemplo](automation/example.json) para fora do checkout. Mudar environment para production, escolher promote ou rollback e preencher revision com o SHA completo. Substituir todos os digests fictícios. current representa a dupla saudável anterior e candidate a nova. Não inverter na reversão. Validar que os quatro artefatos estão disponíveis no registro correto.
3. Adicionar webApp e apiApp com nomes distintos e origin com a origem HTTPS canônica pública sem barra final, porta ou caminho. Para host fly.dev, usar o nome da web. O parâmetro opcional googleClientId deve ser o ID público web de produção. Se omitido, a entrada Google não aparece no build. O gerador não aceita nomes de homologação. Conferir manualmente titularidade e destino DNS.
4. Marcar ci, backup, compatible e approved somente diante de evidência e autorização. A automação verifica a CI da main no GitHub e aceita os demais campos como declarações. A decisão, a restauração e a compatibilidade precisam de registro independente. Não usar a ficha fictícia como evidência.
5. Definir TAG, RUN_ID, FICHA e SAIDA no shell. RUN_ID identifica a execução de push da main no repositório do projeto. Usar um diretório de saída novo fora do repositório.

```sh
set -euo pipefail
umask 077
mkdir "${SAIDA:?}"
bash scripts/prepare-production.sh "${TAG:?}" "${RUN_ID:?}" < "${FICHA:?}" > "$SAIDA/plano.json"
jq -e '.dryRun == true and .environment == "production"' "$SAIDA/plano.json"
for app in api web; do
  jq -er ".$app" "$SAIDA/plano.json" > "$SAIDA/$app.toml"
  fly config validate --strict --config "$SAIDA/$app.toml"
done
```

O script rejeita árvore suja, tag leve, revisão fora do histórico local de origin/main, divergência de SHA, outra branch ou evento, CI incompleta ou qualquer trabalho sem sucesso. O [gerador interno](../../tooling/release/prepare.mjs) aceita entradas sintéticas para testes e não substitui a consulta autenticada do script. A saída não executa a sequência nem comprova os digests.

## Execução futura sob autorização

- **Rede e capacidade.** A configuração propõe a região gru já usada no projeto. Não fixa classe de máquina, volume, orçamento ou quantidade de réplicas. Aprovar custo e isolamento antes de criar recursos. Usar rede privada separada da homologação, API sem serviço público e web como única entrada HTTPS. Verificar DNS, certificado, proxy e exposição das portas 3001 e 9091. Não aplicar os TOMLs da homologação em produção.
- **Banco e chaves.** Banco e papéis exclusivos de produção, conexão direta para migrações se houver pooler, SMTP e remetente verificados, chaves próprias de sessão, Google, push e integrações. Seguir a [matriz de configuração](INFRASTRUCTURE.md). Validar recuperação de senha, expiração de sessão, retenção e [restauração](BACKUP_RECOVERY.md). Usar apenas nomes de segredos nas evidências.
- **Imagens.** Construir a partir da revisão conferida. O Dockerfile da web fixa o proxy no build. Usar a origem interna gerada, manter o afinador ligado e validar os argumentos do build antes de registrar os digests. Não reaproveitar a imagem web de homologação. Configurar a impressão do certificado Android do canal correto. Executar `node tooling/release/check.mjs` com cada alvo web, api, mobile e store em seu ambiente próprio. Não fornecer segredos de API ao build dos clientes.
- **Promover.** Uma operação por vez por ambiente. Conferir cópia restaurável e compatibilidade com clientes anteriores. Na promoção, a API tem release_command para migrações. Verificar prontidão privada antes da web. Depois, rodar a sonda na origem final e o [aceite funcional](ACCEPTANCE_TESTS.md). A entrega Android segue o [processo próprio](GOOGLE_PLAY.md).
- **Reverter.** Restaurar primeiro a imagem e configuração anteriores da web. Verificar a jornada com a API nova, depois retornar a API compatível. O modelo de reversão omite o comando de migração. Confirmar no plano efetivo do provedor que nenhuma migração será executada. Preservar dados e monitorar. Interromper diante de incompatibilidade de esquema e acionar o [plano de recuperação](DISASTER_RECOVERY.md).

## Ensaios e limites

- Os testes reproduziram as falhas antes dos ajustes. Faltavam exclusões para dumps e certificados, um controle de prontidão entre os dois deploys e validações da revisão. A [CI](../../.github/workflows/ci.yml) passa a executar o planejador de reversão e os testes do diretório de release. Os testes de deploy substituem o executável da Fly e a sonda de rede por processos locais.
- 31 testes de preparação, promoção, reversão, disponibilidade e isolamento passaram. O teste de tag usa um repositório Git temporário e uma resposta simulada da CI. Ensaio com dados fictícios de promoção e reversão gerou quatro TOMLs aceitos por `fly config validate --strict`. Os dois arquivos reais de homologação também passaram. Isso não prova a disponibilidade de nomes, DNS ou recursos financeiros.
- O build Next standalone em cópia isolada com instalação offline usou o proxy do TOML sintético. O manifesto de rotas continha o destino privado de teste. A inicialização em loopback respondeu 200 em `/delete-account`, `/privacy`, `/terms`, `/copyright` e `/tuner`. O endereço sintético da API não foi utilizado para transações. O teste de ponta a ponta das sondas foi feito na homologação.
- Passaram os quatro cenários de restauração com PostgreSQL 17 descartável, a auditoria de dependências sem alertas conhecidos, verificação de limites de dependências e formatação. Não houve restauração de snapshot do provedor. Docker e Podman não estavam disponíveis localmente. A construção das imagens da base foi verificada na CI.

Repetição local na raiz com Node 22, pnpm do projeto, Git, Bash, jq e PostgreSQL 17. O restore usa sua própria instância temporária.

```sh
node --test tooling/release/*.test.mjs docs/production/automation/plan.test.mjs
bash -n scripts/deploy-homolog.sh
bash -n scripts/prepare-production.sh
pnpm --filter @missa/backend test:restore
pnpm audit --audit-level moderate
pnpm deps:check
pnpm format:check
fly config validate --strict --config backend/fly.toml
fly config validate --strict --config apps/web/fly.toml
```

## Resultado da integração

A [CI de b0d0b57](https://github.com/AfonsoFernando051/Cecilia/actions/runs/51146206206) terminou com sucesso nos cinco trabalhos de verificação, integração do backend, Firefox, WebKit e imagens. Essa execução corresponde ao merge do PR #136. O novo conjunto de verificações da frente 8 passou localmente e ainda depende de uma CI de PR.
