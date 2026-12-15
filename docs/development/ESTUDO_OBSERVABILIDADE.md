# Observabilidade do Cecília em produção

> Estudo histórico. Para configuração, limites e comportamento implementado, consulte o [manual operacional](OBSERVABILIDADE.md). Os limiares abaixo são hipóteses do estudo.
Estudo para [DEM-023](../BACKLOG.md) e [RNF03, RNF04 e RNF08](../product/REQUIREMENTS.md). Proposta para homologação, sujeita a decisão de arquitetura. A análise parte do código em `0510103` e da [topologia de homologação](DEPLOY.md). A infraestrutura de produção e seus dados não foram inspecionados.

## Recomendação

Começar com os logs estruturados existentes, métricas agregadas da API e uma verificação externa independente. Usar os painéis da Fly.io em homologação. Manter no código um formato que funcione em outro provedor. Só contratar armazenamento adicional de logs ou análise de falhas dos clientes quando o piloto mostrar a necessidade e houver decisão sobre custo e privacidade.

O primeiro teste de sucesso é simples. Dado um erro informado por um músico, a equipe deve descobrir se a falha ocorreu no aparelho, na web, na API ou no banco, identificar a versão afetada e medir o alcance sem pedir a cifra nem o endereço compartilhado.

## O que existe e o que falta

| Componente | Evidência e limite | Próxima verificação |
|---|---|---|
| API NestJS | [Middleware](../../backend/src/observability/request-log.ts) escreve um JSON por resposta encerrada em stdout. Inclui nível, método, padrão da rota, status, duração e requestId. [Testes](../../backend/test/observability.integration.test.ts) cobrem dados sensíveis e rotas desconhecidas. | O evento `close` também ocorre no abandono. Antes de contar sucesso, conferir `writableFinished` e classificar interrupção separadamente. |
| Correlação | A API devolve `X-Request-Id`. Aceita valores do chamador de até 64 caracteres com letras ASCII, números, ponto, hífen e sublinhado. | Esse formato ainda aceita texto privado e IDs repetidos. Gerar UUID no servidor como referência canônica. Planejar compatibilidade com os testes e consumidores atuais antes da troca. |
| Web e app | Em homologação a [web](../../apps/web/next.config.mjs) encaminha `/api/v1` à API privada. Ambos os clientes usam esse endereço público. | Confirmar que o cabeçalho chega nos dois clientes inclusive em 4xx e 5xx. Falhas anteriores à API podem não ter ID. |
| Banco e processo | O [check privado](../../backend/fly.toml) consulta a prontidão a cada 30 segundos. | Monitorar também o caminho público. O check interno não testa DNS, TLS, proxy público nem a tela inicial. |
| Tarefas | A [eliminação de contas](../../backend/src/identity/infrastructure/account-purge-schedule.ts) roda ao iniciar e a cada hora. O [preenchimento de links](../../backend/src/catalog-links/infrastructure/link-fill-schedule.ts) pode aguardar cota. Ambos registram falhas. | Medir última execução bem-sucedida, duração e resultado. Diferenciar espera prevista, rotina desabilitada e falha. |
| Exceções | O [filtro](../../backend/src/kernel/api/application-error-filter.ts) trata ApplicationError. Outras exceções seguem o Nest. A [inicialização](../../backend/src/main.ts) registra a mensagem do erro. | Auditar stdout e stderr do processo inteiro, inclusive proxy, framework e migrações. Testar mensagens com marcadores fictícios antes de exportar logs. |

## Como investigar hoje

Para homologação, com acesso autorizado, consulte o estado da API e filtre a resposta pública para exibir somente o status e o identificador.

~~~sh
fly checks list -a cecilia-api-homolog
curl -sS --max-time 10 -D - -o /dev/null https://cecilia-homolog.fly.dev/api/v1/health/ready |
  grep -iE '^(HTTP/|x-request-id:)'
~~~

Na busca de logs da API, restrinja o intervalo ao horário UTC do erro e procure o ID exato. Para acompanhar uma reprodução com um ID conhecido, use o terminal autorizado. Substitua o exemplo por uma referência técnica, nunca por um link ou token.

~~~sh
fly logs -a cecilia-api-homolog | grep -F '00000000-0000-4000-8000-000000000000'
~~~

A consulta ao vivo só mostra o que chega durante o acompanhamento. Para ocorrências anteriores use a busca histórica disponível no ambiente. Como o ID atual pode se repetir, confirme também horário, método e rota. Não compartilhe a saída bruta.

| Sinal | Próxima ação |
|---|---|
| Página pública falha e prontidão privada passa | Conferir a máquina web, o encaminhamento e a versão publicada. Comparar com a saúde pública da API. |
| `/api/v1/health` responde e `/api/v1/health/ready` falha | Verificar conectividade, saturação do pool, conexões e estado do PostgreSQL. Evitar capturar SQL e valores dos parâmetros. |
| API retorna 401, 403, 412 ou 429 | Separar sessão, permissão, versão desatualizada e limitação de tentativas. Verificar aumento por rota após deploy. |
| Download retorna 200, mas a cópia não abre | Conferir interrupção, integridade, armazenamento, validade e versão do cliente. Um 200 não comprova instalação. Reproduzir pelo [aceite offline](OFFLINE_ACCEPTANCE.md). |
| Sem ID ou sem registro correspondente | Verificar horário, disponibilidade da coleta, conectividade e proxy. Um erro local pode ocorrer antes do envio. Não concluir indisponibilidade da API só pela ausência do log. |

## Dados mínimos propostos

Um exemplo sintético de falha após a instrumentação proposta seria

~~~json
{"timestamp":"2026-12-15T12:00:00Z","service":"api","environment":"staging","release":"example","level":"error","event":"http_request","requestId":"00000000-0000-4000-8000-000000000000","method":"GET","route":"/api/v1/events/:eventId/offline-manifest","status":503,"outcome":"completed","durationMs":842,"errorCode":"dependency_unavailable"}
~~~

`completed` significa que o transporte terminou. O status indica o resultado HTTP. Para `aborted` sem cabeçalhos enviados, usar status nulo. Permitir apenas códigos de erro definidos em catálogo, sem interpolar mensagens. Usar horário UTC, versão do build e ambiente definidos na implantação.

- **Clientes** — mostrar “Copiar código de suporte” em falhas inesperadas com ID. Sem resposta, oferecer um resumo local com horário, versão, plataforma, operação e categoria fixa. Para downloads, distinguir rede, integridade, armazenamento e expiração. Começar com cópia voluntária, sem fila de envio em segundo plano.
- **Privacidade** — permitir campos por lista explícita. Excluir IP dos logs operacionais, e-mail, IDs de conta ou ministério, URLs reais, consultas, corpos, cabeçalhos brutos, cookies, códigos de convite, links compartilhados, SQL, textos, cifras, áudio e capturas de tela. Desligar gravação de sessões. Filtrar antes da saída do processo, inclusive em erros inesperados.
- **Acesso** — separar homologação e produção. Dar acesso nominal à operação, restringir exportações e revisar permissões. Separar auditoria de decisões administrativas e eventuais registros legais de acesso. Validar requisitos de retenção em trilha própria antes de coletar IP.
- **Retenção** — propor sete dias de logs operacionais no piloto e 35 dias de agregados para apurar o mês. Verificar a exclusão também nas cópias exportadas. São parâmetros para decisão. A [Fly.io documenta](https://docs.fly.io/monitoring/metrics) aproximadamente 15 dias para métricas gerenciadas. Para a meta mensal, persistir agregados diários de contagens e histogramas ou contratar retenção adequada. Não calcular o p95 mensal pela média dos percentis diários.

## Painel e alertas do piloto

Coletar métricas compatíveis com Prometheus em endpoint interno, sem exposição pelo proxy público. Restringir dimensões a serviço, ambiente, método normalizado, rota do framework, classe HTTP, resultado e tarefa conhecida, conforme cada métrica. Usar `unmatched` e `other` para valores desconhecidos. IDs de requisição pertencem aos logs. Conferir as dimensões que a plataforma já adiciona antes de criar outras.

| Indicador proposto | Regra inicial para homologação | Resposta |
|---|---|---|
| Sonda externa por minuto na página e na prontidão | Três falhas consecutivas, incluindo timeout | Acionar operação e comparar web, API e banco |
| `cecilia_http_requests_total` | Pelo menos 5% de 5xx em 5 min com 100 ou mais respostas concluídas, excluindo sondas | Agrupar por rota e correlacionar com deploy. Em baixo tráfego, manter sonda e investigar 3 erros consecutivos na operação crítica |
| `cecilia_http_duration_seconds` | p95 acima de 0,5 s por 10 min em leituras comuns com amostra suficiente | Comparar com banco, CPU, memória e reinícios. Separar PDF e downloads das leituras comuns |
| `cecilia_job_last_success_timestamp_seconds` | Eliminação sem sucesso por 2 h ou série ausente após tolerância de inicialização | Verificar se a máquina está ativa e se houve erro. Confirmar a próxima execução bem-sucedida, inclusive quando zero contas venceram |
| Integridade da coleta | Ausência de amostras por 5 min, mesmo com sonda pública saudável | Verificar coletor e destino antes de interpretar o painel vazio como recuperação |

Os limites são hipóteses. O RNF03 define um teste de carga com 100 usuários concorrentes. O alerta operacional não substitui esse teste. Para o RNF04, medir a proporção de sondas públicas bem-sucedidas por mês e publicar também a cobertura da coleta. A meta de 99,5% equivale a 216 minutos de indisponibilidade em 30 dias. Períodos sem medição ficam explícitos.

Exemplos de PromQL para os nomes propostos, em uma fonte restrita ao ambiente analisado. O primeiro calcula a fração de 5xx por rota. Aplicar o piso de volume na regra de alerta. O segundo usa um histograma clássico em segundos com limite de balde em 0,5.

~~~promql
sum by (route) (increase(cecilia_http_requests_total{outcome="completed",status_class="5xx",route!~".*/health.*"}[5m]))
/
sum by (route) (increase(cecilia_http_requests_total{outcome="completed",route!~".*/health.*"}[5m]))
~~~

~~~promql
histogram_quantile(0.95,
  sum by (le, route) (rate(cecilia_http_duration_seconds_bucket{method="GET",outcome="completed",route="/api/v1/songs"}[10m]))
)
~~~

Definir um responsável e um canal antes de habilitar notificações. Agrupar por ambiente, serviço e sintoma. Incluir horário, versão, painel e procedimento, sem logs brutos. Testar abertura, deduplicação e recuperação. A sonda e seu canal precisam funcionar mesmo quando toda a aplicação estiver indisponível.

## Ordem de implantação e aceite

1. **Sem novo serviço de coleta.** Conferir a passagem do ID, inspecionar os [painéis nativos](https://fly.io/monitoring/) e medir por uma semana volume diário, tamanho médio dos registros e frequência de erros. Estimar armazenamento por registros/dia × bytes médios × dias, somando índice e réplicas conforme o fornecedor.
2. **Após ADR e revisão de privacidade.** Instrumentar HTTP e tarefas no backend, manter a aplicação independente do coletor e expor métricas apenas na rede privada. Testar primeiro resposta interrompida, exceção inesperada, falha de inicialização e ausência de dados privados. Garantir que a indisponibilidade do coletor não interrompa a jornada musical.
3. **Homologar de ponta a ponta.** Em ambiente isolado com dados sintéticos, simular banco indisponível, erro de proxy, tarefa parada e perda de conexão durante download. Conferir identificação na web, Android e iOS, alerta recebido e recuperação. Verificar se o endpoint de métricas está inacessível externamente.
4. **Decidir expansão.** Se faltarem eventos antigos, avaliar exportação filtrada e retenção. Se houver falhas nativas sem diagnóstico, avaliar um serviço de erros com dados pessoais, anexos e reprodução de sessão desativados. Se persistir latência sem causa identificada entre serviços, testar rastreamento amostrado via OpenTelemetry. Exigir evidência de custo, segurança e benefício antes de adicionar SDKs.

Para cada ensaio, registrar versão, ambiente, falha simulada, tempo até detecção, responsável, causa, recuperação e evidência sanitizada. O piloto termina quando a equipe consegue localizar o incidente, dimensionar o impacto, demonstrar recuperação e verificar a ausência dos marcadores privados em todos os destinos.
