# Observabilidade do Cecília

[DEM-023](../BACKLOG.md) · [ADR-042](../architecture/ARCHITECTURE.md) · [Estudo inicial](ESTUDO_OBSERVABILIDADE.md) · [Contrato HTTP](../../backend/openapi.yaml)

## O que está disponível

A API gera um identificador de suporte, escreve logs JSON e calcula alertas em memória. A configuração de [homologação](../../backend/fly.toml) habilita a coleta privada do Prometheus na próxima implantação. A aplicação continua atendendo se a porta de métricas estiver ocupada ou o exportador de logs falhar.

O repositório inclui o [painel para importar](../../tooling/observability/cecilia-grafana.json). Para receber e-mails é preciso configurar os monitores na conta gratuita. Para enviar logs ao Loki é preciso configurar credenciais exclusivas do ambiente. Nenhum desses serviços é contratado ou ativado automaticamente. A configuração conhecida é de homologação. Substitua os endereços e separe as credenciais ao preparar produção.

| Origem | Destino | Informação |
|---|---|---|
| Web e mobile | Web pública → API privada | A resposta carrega o código de suporte |
| API | stdout | Um registro por requisição, inclusive sondas e interrupções |
| Coletor Fly | Porta privada 9091 da API | Contadores, histogramas e estado dos alertas |
| API | Grafana Cloud Free, opcional | Lotes limitados de metadados HTTP, sem sondas |
| UptimeRobot Free | Endereços públicos | Verificações HTTP e aviso por e-mail ao contato configurado |

## 1. Conferir localmente

Siga a [preparação do backend](../../backend/README.md#execução-local). Defina `METRICS_PORT=9091` em `backend/.env`, deixe as três variáveis Loki ausentes e reinicie a API. Em um segundo terminal, execute

~~~sh
curl -sS -D - -o /dev/null http://127.0.0.1:3001/api/v1/health/ready | grep -iE '^(HTTP/|x-support-id:)'
curl -sS http://127.0.0.1:3001/api/v1/health/operations
curl -fsS http://127.0.0.1:9091/metrics | grep '^cecilia_'
curl -sS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3001/api/v1/metrics
~~~

Espere prontidão 200 quando o banco responder, um UUID, estado operacional `ok` na ausência de alertas, amostras do Prometheus na porta dedicada e nenhuma exposição pública das métricas. A última chamada deve retornar um status diferente de 200. Não crie proxy, IP público ou regra de acesso externo à porta 9091.

## 2. Investigar uma ocorrência

Peça horário com fuso, plataforma, versão do app, ação e código de suporte. Nas telas que usam a mensagem compartilhada de erro, uma resposta 5xx com `X-Support-Id` válido acrescenta o código à mensagem. O cliente descarta valores fora do formato UUID v4. Um erro de DNS, de rede ou anterior à API pode não ter código. Não solicite captura com cifras, convite, token ou e-mail.

1. Converta o horário para UTC. Na busca de logs da API, procure o UUID no campo `requestId`. O `X-Request-Id` pode ecoar um identificador de quem chamou por compatibilidade. A referência confiável é `X-Support-Id`, gerada pela API mesmo se o chamador forneceu outro ID.
2. Confira `route`, `method`, `status`, `durationMs` e `outcome`. `completed` indica transporte concluído, inclusive em 4xx e 5xx. `aborted` usa status interno 0. O navegador não recebe um código HTTP 0 da API.
3. Compare o horário com a implantação e o painel da mesma aplicação. Separe erro isolado de falha por rota ou máquina. Para 401/403/412/429, consulte o [diagnóstico HTTP](OPERACAO_LOCAL.md).
4. Se a cópia não abrir apesar de um download 200, verifique rede, gravação, validade e integridade no aparelho pelo [roteiro offline](OFFLINE_ACCEPTANCE.md). O servidor não confirma a instalação local.

Para acompanhar uma reprodução na Fly, use `fly logs -a cecilia-api-homolog` em terminal autorizado. No Loki, substitua o UUID sintético desta consulta LogQL.

~~~logql
{service="cecilia-api"} | json | requestId="00000000-0000-4000-8000-000000000000"
~~~

O logger HTTP usa padrões do Nest, por exemplo `/api/v1/events/:eventId`, ou `unmatched`. Métodos desconhecidos viram `OTHER`. IP, query string, parâmetros reais, corpo, cabeçalhos brutos e conteúdo musical ficam fora da seleção. Exceções inesperadas passam por uma resposta 500 genérica antes do logger HTTP padrão. Não exporte stdout completo, mensagens de inicialização, dados do banco ou logs de terceiros. Restrinja acesso por ambiente e mantenha auditoria e eventuais registros legais em trilhas próprias.

## 3. Configurar o painel gratuito

A [Fly.io](https://docs.fly.io/monitoring/metrics) fornece Prometheus e Grafana gerenciados sem cobrança adicional na documentação consultada, com cerca de 15 dias de métricas. A seção [metrics](https://docs.fly.io/reference/configuration/#the-metrics-section) do arquivo da API aponta para `/metrics` na porta 9091. Fora da Fly, o listener usa loopback. Na máquina Fly, usa `::` para a rede interna. O isolamento depende de manter a API privada conforme o [deploy](DEPLOY.md).

1. Depois de publicar a versão no ambiente autorizado, abra o Grafana da organização Fly. No Explore, confirme `cecilia_alert_active{app="cecilia-api-homolog"}`.
2. Importe o [JSON](../../tooling/observability/cecilia-grafana.json), selecione a fonte Prometheus da Fly e confira o nome da aplicação no campo **Aplicação Fly**. Use o nome da API, não o da web.
3. Verifique os oito painéis. O tráfego e a latência excluem as sondas. Séries de erro podem não existir antes da primeira ocorrência. Em caso de gráfico vazio, confirme a coleta e o filtro de aplicação antes de concluir que não há falhas.

| Série | Interpretação |
|---|---|
| `cecilia_http_requests_total` | Contagem por método, rota, classe HTTP e desfecho. Interrupções usam `none` na classe. |
| `cecilia_http_duration_seconds` | Histograma cumulativo das respostas concluídas com limites de 0,05 a 10 segundos e +Inf. Use `rate` antes de agregar instâncias. |
| `cecilia_job_runs_total` | Execuções por tarefa e resultado. `link_fill` com sucesso indica que a rodada terminou, inclusive quando não havia trabalho. |
| `cecilia_push_subscriptions_total` | Pedidos de inscrição para receber avisos, por canal e resultado (`active`, `refused`, `unavailable`). |
| `cecilia_push_subscriptions_expired_total` | Inscrições que o serviço de push disse que não valem mais, por canal; esperam a renovação do aparelho. |
| `cecilia_push_deliveries_total` | Avisos entregues ao serviço de push, por canal (`android`, `ios`, `web`), tipo (`setlist`, `start`, `roster-assigned`, `roster-rescheduled`, `roster-reminder`, `roster-declined`, `signup`) e resultado (`sent`, `gone`, `failed`). `gone` é token ou endereço que não vale mais, e a inscrição é apagada. As rodadas (`push_reminders` e, para a escala, `roster_notices`, e, para contas novas, `signup_notices` em `cecilia_job_runs_total`) rodam a cada minuto. |
| `cecilia_job_last_success_timestamp_seconds` | Instante Unix da última conclusão com sucesso. A série aparece após o primeiro sucesso. |
| `cecilia_log_dropped_total` | Linhas perdidas pelo exportador opcional em fila cheia ou lote rejeitado. Não contabiliza perdas no encerramento do processo. |
| `cecilia_alert_active` | 1 ou 0 por motivo e máquina. Os motivos ficam na rede privada. |

## 4. Receber alertas por e-mail

Na conta [UptimeRobot Free](https://uptimerobot.com/pricing/), crie monitores HTTP(S) do tipo GET com intervalo de **5 minutos**. Selecione só o contato de e-mail verificado e avisos de falha e recuperação. Não habilite SMS, chamadas, testes pagos ou atualização de plano. As URLs abaixo pertencem à homologação.

| Monitor | URL | Se falhar |
|---|---|---|
| Web | `https://cecilia-homolog.fly.dev/delete-account` | Conferir DNS, TLS e máquina web. O GET só abre a página informativa. |
| API | `https://cecilia-homolog.fly.dev/api/v1/health` | Conferir proxy, processo e rede privada. |
| Banco | `https://cecilia-homolog.fly.dev/api/v1/health/ready` | Se a API responde, verificar conexão e saturação do PostgreSQL. |
| Operação | `https://cecilia-homolog.fly.dev/api/v1/health/operations` | Ver `cecilia_alert_active` no painel da máquina afetada. |

A rota de operação só retorna `200 {"status":"ok"}` ou `503 {"status":"unavailable"}` quando atendida normalmente. Ela não executa consulta ao banco e não deve substituir o check de prontidão da Fly. Um problema operacional não deve retirar a API do ar.

| Motivo privado | Limite implementado por processo | Primeira ação |
|---|---|---|
| `http_5xx` | Pelo menos 5% de 5xx em 100 ou mais respostas concluídas nos últimos cinco grupos de um minuto | Ordenar rotas por falhas e comparar com o último deploy |
| `slow_reads` | Mais de 5% acima de 500 ms em pelo menos 100 leituras GET 2xx nos últimos dez grupos de um minuto | Conferir p95 e saturação. Entram listas de músicas, artistas, ministérios e playlists e o repertório do evento. Manifestos offline e exportações ficam fora |
| `account_purge` | Duas horas sem sucesso desde a inicialização ou último sucesso | Conferir agendador, banco e próxima rodada. Não executar exclusões manualmente para testar |
| `metrics_missing` | Cinco minutos sem GET de métricas quando `FLY_APP_NAME` e `METRICS_PORT` estão definidos | Conferir porta, seção de coleta e logs de inicialização. Uma leitura manual também reinicia esse relógio |

Os grupos incluem o minuto atual. Sondas e respostas interrompidas ficam fora do cálculo de erros e lentidão. Cada processo mantém seu próprio estado, perdido no reinício. Uma sonda pode perder alertas breves ou atingir outra réplica. A leitura do endpoint privado confirma acesso ao coletor, sem garantir que o destino armazenou os dados. O intervalo gratuito não equivale à sonda de um minuto proposta no estudo. Os números do painel não demonstram sozinhos o RNF03 ou a disponibilidade mensal do RNF04.

## 5. Exportar logs ao Loki somente no plano gratuito

A configuração padrão mantém a exportação desligada. Se o ambiente não tiver franquia de saída de rede suficiente, mantenha essa opção. O [Grafana Cloud Free](https://grafana.com/pricing/) informa 50 GB de logs por mês e 14 dias de histórico na consulta deste estudo. Confira novamente o plano e o consumo compartilhado antes de habilitar. A implementação não consulta a fatura nem identifica se a conta está em plano pago.

1. Use uma instância Free separada por ambiente. Gere credencial limitada à escrita de logs. Não use token administrativo.
2. No gerenciador de segredos do backend, defina em conjunto `LOKI_URL` (HTTPS no formato `https://logs-REGIAO.grafana.net/loki/api/v1/push` com o host real em minúsculas), `LOKI_USER` (ID numérico) e `LOKI_TOKEN`. Não os coloque em variáveis públicas, arquivos versionados, tickets ou comandos gravados no histórico.
3. Reinicie no ambiente autorizado. Faça uma leitura comum e procure o código no Loki após um minuto. Sondas de saúde são excluídas. Se o destino for inválido ou faltar credencial, o backend registra um aviso genérico e desliga a exportação.
4. Confira o consumo do plano e `cecilia_log_dropped_total`. Para desligar, remova as três variáveis, reinicie e revogue a credencial. Os logs locais continuam disponíveis.

O [exportador](../../backend/src/observability/loki.ts) envia no máximo 100 linhas por minuto por processo em funcionamento contínuo, com prioridade para 5xx e interrupções. São até 4,464 milhões de linhas em 31 dias por processo, cerca de 2,23 GB se cada linha tiver 500 bytes, antes de protocolo e transporte. Réplicas multiplicam o volume. A fila é volátil, com um lote em voo, timeout de cinco segundos, sem redirecionamento nem repetição automática. Em falha, o atendimento continua. Logs operacionais não substituem uma trilha de auditoria.

## 6. Validar e reverter

- Execute `pnpm verify`. Para a integração use um banco descartável em `TEST_DATABASE_URL` e `pnpm --filter @missa/backend test:integration`. Os [testes HTTP](../../backend/test/observability.integration.test.ts), [limiares](../../backend/src/observability/alerts.test.ts), [exportador e listener](../../backend/src/observability/telemetry.test.ts) e [agendadores](../../backend/test/job-metrics.test.ts) não precisam de credenciais externas.
- Na homologação, confirme a passagem do código pela web e pelo app, a ausência de dados sensíveis, as oito consultas e o isolamento da porta. Teste falha e recuperação usando um monitor temporário apontado primeiro a uma rota inexistente e depois à saúde. Confirme os dois e-mails e remova o monitor de teste. Nunca interrompa o banco de produção para esse ensaio.
- Registre versão, ambiente, horário UTC, sintoma, código de suporte, tempo de detecção, causa, ação e recuperação. Não anexe logs brutos. O aceite externo continua pendente até existir evidência no ambiente.
- Para reverter a coleta, retire `METRICS_PORT` e a seção `[metrics]` juntos, desative o exportador conforme acima e ajuste as sondas. Nenhuma migração de banco é necessária. Uma versão sem `/health/operations` exige pausar o monitor correspondente para evitar falso alarme.
