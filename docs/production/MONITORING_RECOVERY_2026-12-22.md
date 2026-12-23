# Frente 9 · monitoramento, recuperação e carga em 22/12/2026

**Manter em homologação.** A API local atende à meta de leitura com 100 usuários. Ainda faltam a recuperação de uma cópia gerenciada, a confirmação da retenção e a entrega de alertas a um responsável. Usamos ferramentas locais e consultas de leitura nos recursos existentes. Nenhuma publicação ou contratação.

## Monitoramento

O smoke da web e a prontidão da API passaram em homologação. Uma amostra de resposta HTTP 200 levou 129 ms em /delete-account, 104 ms em /api/v1/health, 94 ms em /api/v1/health/ready e 104 ms em /api/v1/health/operations. /metrics e /api/v1/metrics retornaram 404 na entrada pública.

Executamos as oito consultas do [painel](../../tooling/observability/cecilia-grafana.json) no Prometheus da Fly para cecilia-api-homolog. Na ordem do arquivo, retornaram 2, 1, 0, 0, 4, 4, 4 e 1 séries. Os quatro alertas estavam inativos e o contador de logs descartados estava zerado. As duas consultas sem séries deixam erros e cancelamentos inconclusivos. Não há evidência de disponibilidade mensal. Confirmar painel salvo, quatro monitores externos e recebimento de falha e recuperação em exercício controlado conforme o [roteiro](OBSERVABILITY_CHECK.md).

O alerta local slow_reads agora inclui GET /api/v1/events/:eventId/setlist. Antes, essa leitura podia degradar sem contribuir para o alerta. O teste cobre a rota e a exclusão de exportações. O critério continua acima de 5% de leituras comuns bem-sucedidas com duração superior a 500 ms, com ao menos 100 amostras em dez intervalos de um minuto. O ensaio local conferiu a rota parametrizada nas métricas privadas.

~~~sh
node tooling/release/smoke.mjs https://cecilia-homolog.fly.dev
set -o pipefail
fly checks list --app cecilia-api-homolog --json | node tooling/release/ready.mjs
fly mpg backup list "$CLUSTER_ID" --all --json | node tooling/release/backup-age.mjs
~~~

## Recuperação

Usar o identificador do cluster vinculado à API em sessão autorizada. O comando manual acima mostra apenas a idade em segundos. Considera a cópia completa concluída mais recente com início e fim válidos, sem datas futuras. Falha sem cópia válida ou após 24 horas desde o início. Verificar diariamente e antes de liberar, antecipando a checagem perto do limite. Em falha, suspender a liberação e seguir o [plano de recuperação](DISASTER_RECOVERY.md). O comando não envia alertas.

A listagem do PostgreSQL gerenciado em GRU mostrou duas cópias completas. Em UTC, a de 21/12 iniciou às 00:04:31 e terminou às 00:04:39. A de 22/12 iniciou às 00:04:43 e terminou às 00:04:50. A idade observada foi de 70.361 s. O intervalo de 24 h e 12 s entre inícios excede a meta de 24 h. Uma consulta aprovada não garante o RPO contínuo. Confirmar retenção e pontos disponíveis com o provedor. Restaurar em outro cluster pode gerar cobrança e envolver dados pessoais, por isso o exercício ficou restrito ao PostgreSQL 17 local.

Para repetir, usar dois bancos descartáveis em loopback e seguir o [procedimento](BACKUP_RECOVERY.md). Migrar a origem, iniciar a API com chaves temporárias, cadastrar usuário sintético, criar ministério, evento e música de teste, aprovar a música e publicar o repertório em Sol. Conferir saúde, login, repertório publicado, tom e manifesto offline antes e depois de cada troca.

| Etapa local | Resultado |
| --- | --- |
| Parar a origem e iniciar a cronometragem. Gerar dump e verificar a restauração em destino vazio | 4,41 s |
| Subir API com as alterações no destino e repetir a jornada | 5,65 s acumulados |
| Parar a API, confirmar indisponibilidade, subir o build original de 572df2b no mesmo destino e repetir a jornada | 1,50 s em nova medição |

Sem perda observada na amostra estática. O verificador agora compara também last_value e is_called sem avançar sequências. Mesmo valor com is_called diferente pode repetir uma chave na próxima inserção. A regressão reproduziu essa divergência. O exercício não mede recuperação gerenciada, reconciliação de escritas, retorno da web ou uso em modo avião. A meta de 8 h inclui detecção e resposta.

## Carga da API

[Procedimento](../../tooling/performance/README.md) em Linux com PostgreSQL 17 isolado, 500 sessões, 20 músicas sintéticas e cinco aquecimentos por cenário fora da medição. Três ondas por nível. Cada célula mostra p95 em ms de três execuções independentes. Cada arquivo contém 8.190 leituras. Em 22/12 foram 49.140 leituras. Em 23/12 repetimos a medição após sincronizar com o PR #140. Nenhum erro em 73.710 leituras.

| Cenário | Simultâneos | [572df2b](../../tooling/performance/reports/frente9-572df2b/) | [Com ajustes](../../tooling/performance/reports/frente9-ajustes-572df2b/) | [Ajustes sobre 3cbcb7a](../../tooling/performance/reports/frente9-ajustes-3cbcb7a/) |
| --- | ---: | --- | --- | --- |
| Catálogo | 10 | 45 / 45 / 51 | 46 / 47 / 54 | 61 / 53 / 56 |
| Catálogo | 50 | 159 / 159 / 152 | 156 / 151 / 156 | 162 / 154 / 171 |
| Catálogo | 100 | 235 / 239 / 235 | 233 / 238 / 226 | 238 / 229 / 269 |
| Catálogo | 250 | 590 / 627 / 644 | 631 / 683 / 579 | 596 / 567 / 703 |
| Catálogo | 500 | 1043 / 989 / 969 | 961 / 904 / 929 | 1043 / 1021 / 1107 |
| Repertório | 10 | 27 / 26 / 30 | 34 / 30 / 27 | 35 / 24 / 27 |
| Repertório | 50 | 119 / 122 / 118 | 121 / 126 / 113 | 109 / 104 / 121 |
| Repertório | 100 | 255 / 245 / 230 | 232 / 243 / 217 | 223 / 225 / 321 |
| Repertório | 250 | 481 / 511 / 490 | 499 / 492 / 476 | 574 / 478 / 590 |
| Repertório | 500 | 901 / 974 / 908 | 925 / 960 / 966 | 962 / 920 / 1200 |
| Download | 10 | 25 / 29 / 27 | 31 / 25 / 34 | 23 / 25 / 34 |
| Download | 50 | 113 / 109 / 109 | 111 / 124 / 119 | 114 / 113 / 145 |
| Download | 100 | 200 / 230 / 214 | 250 / 230 / 233 | 225 / 239 / 260 |
| Download | 250 | 540 / 534 / 513 | 526 / 519 / 529 | 737 / 535 / 643 |
| Download | 500 | 1053 / 1117 / 1065 | 1088 / 1055 / 1106 | 1279 / 1112 / 1537 |

O RNF03 exige p95 de até 500 ms para as leituras comuns com 100 usuários. Na base atual o pior p95 foi 269 ms no catálogo e 321 ms nos repertórios. Download é medido separadamente. Com 250 usuários o catálogo ultrapassou 500 ms nas três rodadas e o repertório em duas. Com 500, todos ultrapassaram. Antes de ampliar a carga, medir separadamente tempo de fila, consultas e processamento da API. As rodadas são locais e algumas coincidiram com verificações no mesmo computador. Não demonstram ganho causal, capacidade hospedada ou abertura em dois segundos no aparelho.

## Revalidação em 23/12

A [CI de 572df2b](https://github.com/AfonsoFernando051/Cecilia/actions/runs/51149781164) passou nos cinco jobs. Após a [falha em 153e26f](https://github.com/AfonsoFernando051/Cecilia/actions/runs/51163819626), o PR #140 atualizou as jornadas de escolha de ministério e domutils. A [CI de 3cbcb7a](https://github.com/AfonsoFernando051/Cecilia/actions/runs/51166298188) passou. Ambas as execuções aprovadas são da develop antes das correções locais desta frente.

A consulta de 23/12 encontrou uma cópia completa com idade de 44.724 s. A nova regressão mostrou que um banco contendo somente uma sequência passava pela verificação inicial. Agora o script rejeita destinos com tabelas ou sequências antes de restaurar. Os seis exercícios de restauração passaram, assim como os 36 testes de ferramentas de liberação e planejamento, a compilação, os tipos do backend e a auditoria de dependências. Os 1.277 testes do backend, lint, formatação e verificação de dependências entre módulos passaram nas duas bases. Os três testes da ferramenta de carga passaram na base inicial. Uma execução duplicada dos testes de liberação no sandbox ficou bloqueada e foi encerrada. A execução completa fora dele passou sem exclusões.

~~~sh
pnpm --filter @missa/backend test:restore
node --test tooling/release/*.test.mjs docs/production/automation/plan.test.mjs
node tooling/release/load-report.mjs tooling/performance/reports/frente9*/*.json
~~~
