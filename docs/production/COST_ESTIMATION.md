# Custo de operação e limites gratuitos

Estimativa de planejamento em 16/12/2026. **Custo adicional contratado nesta preparação: zero.** O ensaio de restauração usou recursos locais. Nenhuma nova máquina, domínio, conta de loja, monitor externo ou banco foi contratado. A hospedagem já existente é uma despesa distinta. Não há uma estimativa honesta de produção integralmente gratuita com o desenho atual da Fly.io.

## Modelo mensal reproduzível

Premissas em dólares dos EUA para 30 dias contínuos. `M` é o preço mensal de **uma** máquina `shared-cpu-1x` com 512 MB em São Paulo, `N` é o número de máquinas, `S` é o volume cobrado de dados do banco em GB e `E` é a saída faturável à internet em GB. As duas máquinas da configuração atual são web e API. Contar também sobreposição durante deploy e réplicas adicionais ao recalcular.

| Componente | Base de cálculo | Fonte |
|---|---|---|
| Computação | `N × M`. A tabela simplificada usa US$ 3,69 em `iad` ou `ewr`. Não aplicar como cotação de `gru`. | [Tarifas Fly](https://docs.fly.io/about/pricing/) e [calculadora regional](https://fly.io/calculator/) |
| PostgreSQL Developer | US$ 4 com armazenamento incluído até 5 GB e sem pooler. Verificar o limite de conexões antes de dimensionar. | [Managed Postgres](https://docs.fly.io/postgres/) |
| PostgreSQL Basic | US$ 38 mais US$ 0,28 × `S`. Usado apenas como cenário comparativo. | [Planos de banco](https://docs.fly.io/postgres/) |
| Tráfego | No modelo por região, US$ 0,04 × `E` na América do Sul. A tabela indica transferência interna na mesma região sem custo. Conferir modelo da organização. | [Transferência Fly](https://docs.fly.io/about/pricing/) |
| Coleta nativa | Prometheus e Grafana gerenciados sem acréscimo informado, retenção aproximada de 15 dias | [Métricas Fly](https://docs.fly.io/monitoring/metrics) |

### Simulação de crescimento

Somas **por ambiente**. A coluna ilustrativa usa `M = US$ 5` como hipótese numérica, sem atribuir esse preço à região. Substituir pelo preço real da conta. Tráfego e armazenamento são hipóteses independentes do número de pessoas.

| Cenário hipotético | Máquinas | Banco e armazenamento | Saída/mês | Fórmula em US$ | Exemplo com M = 5 |
|---|---:|---|---:|---|---:|
| Piloto | 2 | Developer, até 5 GB | 10 GB | `2M + 4 + 0,40` | 14,40 |
| Produção pequena | 2 | Basic, 5 GB | 50 GB | `2M + 38 + 1,40 + 2` | 51,40 |
| Mais tráfego e uma réplica | 3 | Basic, 20 GB | 250 GB | `3M + 38 + 5,60 + 10` | 68,60 |
| Duas máquinas por serviço | 4 | Basic, 50 GB | 1.000 GB | `4M + 38 + 14 + 40` | 112,00 |

Com piloto e produção pequena simultâneos, o exemplo soma US$ 65,80 mensais. Cada dólar a mais em `M` aumenta essa soma em US$ 4. Cada 100 GB adicionais de saída elegível acrescenta US$ 4. Nenhum cenário comprova capacidade ou disponibilidade. Medir tráfego real de downloads, exportações PDF e PowerPoint, arquivos estáticos, chamadas e exportação de logs antes de dimensionar.

## O que pode ultrapassar o orçamento

- **Crédito não é teto.** A [política da Fly](https://docs.fly.io/about/pricing/) admite transição automática de Free para Developer após exceder a franquia. Não descontamos créditos, promoções, isenções ou recursos de planos antigos. A [restauração gerenciada](https://docs.fly.io/flyctl/cmd/fly_mpg_restore) cria cluster cobrado separadamente.
- **Logs e sondas.** O [Grafana Cloud Free](https://grafana.com/pricing/) informa 50 GB de ingestão de logs por mês e histórico de 14 dias. O [UptimeRobot Free](https://uptimerobot.com/pricing/) permite verificações de cinco em cinco minutos. Quatro endereços equivalem a aproximadamente 34.560 sondas em 30 dias antes de rechecagens. O tráfego e a ingestão devem entrar na conta. Manter Loki desligado sem franquia de saída confirmada.
- **Distribuição.** A [inscrição no Google Play](https://support.google.com/googleplay/android-developer/answer/6112435?hl=pt-BR) informa US$ 25 uma vez. A [Apple](https://developer.apple.com/programs/enroll/) informa US$ 99 por ano, com variação regional e possibilidade de isenção para organizações elegíveis. Sem contas existentes ou isenções, o primeiro ano soma US$ 124 de referência. Não iniciar inscrições nesta etapa.
- **Itens sem valor contratado aqui.** Domínio, SMTP, envio de dados entre regiões, IP dedicado, armazenamento de artefatos, build remoto, processamento de backups, operação, licenças e impostos não entram na tabela. Para orçamento em reais, aplicar a cotação efetiva do meio de pagamento, taxas e tributos na data do orçamento.

## Regra operacional para manter esta frente gratuita

1. Trabalhar com o PostgreSQL e ferramentas já instaladas. Não iniciar criação de recursos, nova réplica, restore gerenciado ou serviços de notificação pagos.
2. Antes de qualquer contratação futura, registrar valor de `M` em `gru`, plano real do banco, consumo atual e acumulado, pró-rata de horas, franquias compartilhadas, custo máximo autorizado e pessoa responsável.
3. Comparar a projeção de 30 dias com o teto aprovado semanalmente. Se não houver teto, manter os serviços opcionais desligados. Alertas de custo não impedem cobrança. Solicitar decisão antes de ativar qualquer despesa nova.
