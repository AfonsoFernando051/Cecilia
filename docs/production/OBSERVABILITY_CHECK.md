# Observabilidade verificada em homologação

[Frente 9 · monitoramento, recuperação e carga em 22/12/2026](MONITORING_RECOVERY_2026-12-22.md)

[Frente 3 · recuperação, monitoramento, carga e reversão em 22/12/2026](OPERATIONS_2026-12-22.md)

[Atualização de 20/12/2026 · iOS, operação, privacidade e decisão de lançamento](IOS_OPERATIONS_2026-12-20.md)

**16/12/2026, cerca de 17h43 a 17h46 de Brasília.** Conferência somente em leitura da API de homologação v29, região gru. O código analisado é o da base `257bc42`. A versão da máquina não comprova que essa revisão esteja publicada. Não foram criados serviços, enviadas notificações, alterados painéis ou coletados logs individuais.

## Sondas prontas para cadastro

No [UptimeRobot Free](https://uptimerobot.com/pricing/), use uma verificação HTTP(S) por linha a cada cinco minutos. Configure um contato confirmado para abertura e recuperação por e-mail. Confira o plano gratuito antes de habilitar. Não selecione SMS, ligações, intervalos pagos ou migração de plano. O tempo abaixo mede uma única chamada a partir desta estação.

| Nome | Endereço de homologação | Resultado observado | Quem investiga |
|---|---|---|---|
| Cecília · Web | https://cecilia-homolog.fly.dev/delete-account | 200 em 390 ms | Web, DNS e TLS |
| Cecília · API | https://cecilia-homolog.fly.dev/api/v1/health | 200 em 88 ms | Backend e proxy |
| Cecília · Banco | https://cecilia-homolog.fly.dev/api/v1/health/ready | 200 em 303 ms | Backend e PostgreSQL |
| Cecília · Operação | https://cecilia-homolog.fly.dev/api/v1/health/operations | 200 em 85 ms | Operação e responsável pela última mudança |

A primeira URL é uma leitura de página informativa. Os três GETs da API devolveram código de suporte. O check privado `ready` da Fly também passou. Uma verificação pontual não demonstra a disponibilidade mensal de 99,5%. Repetir em domínio de produção somente após autorização e implantação. Não apontar o balanceador para o estado operacional.

## Monitoramento por métricas

Executei as oito expressões do [painel](../../tooling/observability/cecilia-grafana.json) contra a [API Prometheus da Fly](https://docs.fly.io/monitoring/metrics), com `app="cecilia-api-homolog"`. A autenticação funcionou com o esquema FlyV1. Não copiar credenciais para comandos versionados nem logs.

| Consulta | Séries retornadas |
|---|---:|
| Volume HTTP por classe | 4 |
| Latência p95 por rota em 5 min | 0 |
| 5xx por rota | 7 |
| Conexões interrompidas por rota | 1 |
| Tempo desde a última execução com sucesso | 4 |
| Rodadas por tarefa e resultado | 4 |
| Alertas por motivo | 4 |
| Descartes do exportador | 1 |

Séries não são incidentes. O contador de tráfego sem sondas não aumentou nos cinco minutos consultados. Havia 414 séries de baldes do histograma, nove limites em 46 combinações. Ampliar a janela da expressão de p95 para três horas retornou 37 séries. Não preencher períodos sem tráfego com latência zero.

As quatro séries `account_purge`, `http_5xx`, `metrics_missing` e `slow_reads` valiam zero. Em homologação, um push sem amostra não comprova entrega. A consulta a `cecilia_push_deliveries_total` não trouxe séries. Validar com aparelho de teste e permissão do responsável após a integração dos canais de notificação, sem usar destinatários reais para ensaios.

## O que ainda falta demonstrar

1. Confirmar o painel salvo no Grafana da organização e o filtro da API correta. As expressões foram executadas diretamente. A instalação visual do painel não foi confirmada.
2. Confirmar os quatro monitores e o destinatário autorizado. Para testar sem derrubar a aplicação, usar um monitor temporário em URL deliberadamente inexistente de um ambiente de ensaio controlado, depois trocar para a saúde. Anotar horário de detecção e recuperação e comprovar os dois e-mails. Descartar o monitor de ensaio.
3. Verificar se o código de suporte informado pelo piloto permite localizar apenas o evento técnico correspondente. Auditar retenção e acessos. Manter Loki desligado se não houver franquia gratuita e autorização de tratamento.
4. Ensaiar o [procedimento de incidentes](INCIDENT_RESPONSE.md). Guardar em registro restrito ambiente, versão, início UTC, detecção, confirmação, responsável, ação, recuperação e evidências sanitizadas. Não colocar nomes, conteúdo musical, URLs privadas ou tokens no ticket.

[Manual de operação](../development/OBSERVABILIDADE.md) · [Retorno ao índice](README.md)
