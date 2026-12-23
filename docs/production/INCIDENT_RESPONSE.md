# Resposta a incidentes

Usar junto do [manual de observabilidade](../development/OBSERVABILIDADE.md). Este procedimento não cria plantão ou integração externa. Antes da primeira release, designar quem coordena a resposta, quem opera o ambiente, quem avalia privacidade e quem autoriza a comunicação. Registrar no diretório interno como acionar cada suplente, sem publicar números ou endereços pessoais.

## Primeiros minutos

1. Registrar horário UTC, ambiente, release, plataforma, sintoma, alcance e código de suporte. O código do usuário corresponde a `requestId` no log. Remover tokens, convite, URL bruta, endereços, cifras, áudio e capturas de dados pessoais.
2. Separar indisponibilidade comum de risco aos dados. Acesso ao ministério errado, conteúdo de outra conta após logout ou perda de registros exigem contenção imediata e participação do responsável por privacidade. Restringir a área afetada e preservar evidências em local protegido. Não esperar que o painel de disponibilidade detecte uma violação de acesso.
3. Suspender novas publicações se houver relação com a versão. Identificar a última versão saudável e a última migração. Consultar as sondas no domínio do ambiente afetado e comparar com o painel privado.
4. Manter uma linha do tempo única. Registrar hipótese, evidência, decisão, executor e próximo horário de atualização. Comunicar apenas impacto confirmado e alternativas seguras. Se houver dados pessoais, encaminhar ao controlador para avaliação dos procedimentos e prazos aplicáveis com assessoria especializada.

Severidade proposta, usando a escala do [backlog](../BACKLOG.md). S0 para perda ou exposição de dados, S1 para a jornada principal indisponível sem alternativa, S2 para falha parcial com alternativa e S3 para impacto secundário. Um cenário com indício de S0 deve ser tratado como tal até esclarecimento.

## Roteamento

| Sinal | Investigação | Contenção e saída |
|---|---|---|
| Web indisponível e API privada saudável | DNS, certificado, release web, proxy interno e rede | Reverter somente web se houver compatibilidade. Confirmar carregamento e uma leitura real pelo domínio público. |
| `/api/v1/health` responde e `/api/v1/health/ready` falha | Serviço PostgreSQL, conexões, credenciais, saturação e migrações recentes | Suspender atividades não essenciais. Se houver corrupção, seguir [recuperação](DISASTER_RECOVERY.md). Voltar após leitura e gravação sintéticas. |
| `/api/v1/health/operations` retorna 503 | Consultar `cecilia_alert_active` por máquina. Separar lentidão, 5xx, coleta ausente e eliminação atrasada | Tratar a causa e confirmar retorno a zero e estabilidade na janela completa. Não usar essa rota para retirar máquinas do tráfego. |
| Usuário sem acesso a downloads | Diferenciar resposta interrompida, expiração, armazenamento, sessão e remoção do ministério | Proteger a última cópia válida. Não orientar limpeza de dados ou logout antes de tocar. Conferir [aceite offline](../development/OFFLINE_ACCEPTANCE.md). |
| Alertas duplicados ou ausentes | Conferir `push_reminders`, preferências, inscrição e `cecilia_push_deliveries_total`. Verificar fuso e ocorrência. | Evitar reenvio em massa. Testar só com conta sintética. `sent` significa aceitação pelo provedor e não comprova leitura no aparelho. |
| Repetições não aparecem | Comparar `event_recurrences`, janela e datas geradas com o calendário | Preservar as ocorrências e repertórios existentes. Não recriar a série sem confirmar ausência de duplicidade. |
| Perda de telemetria | Conferir `metrics_missing`, porta interna, filtro da aplicação e `cecilia_log_dropped_total` | Restaurar coleta sem expor a porta. Se Loki falhar, usar logs locais protegidos. Registrar intervalos sem cobertura. |

## Consultas complementares

No Prometheus da Fly, substituir o filtro pela aplicação correta. A primeira consulta destaca o tempo desde a última execução bem-sucedida. Uma rotina sem primeiro sucesso ainda não terá amostra. A segunda separa entrega, inscrição obsoleta e falha por tipo de aviso.

~~~promql
time() - cecilia_job_last_success_timestamp_seconds{app="cecilia-api-homolog",task=~"push_reminders|event_recurrences|account_purge|link_fill"}
~~~

~~~promql
sum by (kind, result) (increase(cecilia_push_deliveries_total{app="cecilia-api-homolog"}[15m]))
~~~

O [agendador de lembretes](../../backend/src/notifications/infrastructure/reminder-schedule.ts) roda ao iniciar e a cada minuto. As [métricas](../../backend/src/observability/metrics.ts) distinguem o sucesso da rodada do resultado de cada envio. A rota de operações não cobre todos os agendadores. Acompanhar falhas dessas tarefas separadamente.

## Registro e encerramento

| Campo | Preencher durante o incidente |
|---|---|
| Identificador e escopo | Ambiente, plataforma, horário inicial, gravidade, funções afetadas e release |
| Detecção | Sonda, suporte ou inspeção. Horário e cobertura da coleta |
| Ações | Hipótese, evidências sanitizadas, responsáveis, horários e resultado |
| Privacidade | Avaliação encaminhada, responsável e referência restrita. Nenhum dado pessoal no ticket público |
| Recuperação | Horário de retorno, revisão dos dados, sondas e jornada validadas |
| Prevenção | Causa, teste de regressão, responsável, prazo e critério de conclusão |

Encerrar quando o indicador afetado voltar à faixa esperada na janela de observação, o fluxo do usuário for validado e não houver risco de integridade sem controle. Registrar ações pendentes separadamente. Em recuperação de dados, medir RPO e RTO. Para regressão de código, seguir o [processo de release](RELEASE_PROCESS.md).
