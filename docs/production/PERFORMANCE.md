# Desempenho da jornada musical

[Frente 9 · monitoramento, recuperação e carga em 22/12/2026](MONITORING_RECOVERY_2026-12-22.md)

[Frente 3 · recuperação, monitoramento, carga e reversão em 22/12/2026](OPERATIONS_2026-12-22.md)

**Reteste de 16/12/2026 sobre a develop em `4737fc8`.** Com 100 participantes, o p95 do repertório ficou entre **215 e 239 ms** nas três execuções após a correção. A mediana dos três p95 caiu de 406 para 228 ms (43,8%). Para o download, caiu de 317 para 225 ms (29,0%). As três operações cumpriram o limite de 500 ms no ensaio local com 100 participantes. A abertura em até dois segundos no aparelho de referência continua pendente para o [RNF03](../product/REQUIREMENTS.md).

## O que mudou no backend

- A [autorização](../../backend/src/ministries/application/ministry-access.ts) consultava a lista inteira de membros ao validar a participação e novamente ao verificar as capacidades. Agora o PostgreSQL filtra a associação pelo ministério e pelo usuário autenticado, usando a chave única existente. A listagem administrativa continua completa.
- A [leitura do repertório](../../backend/src/setlists/infrastructure/postgres-setlists.ts) reúne versão do rascunho, itens permitidos e publicação mais recente em uma consulta, antes três quando havia publicação. A leitura isolada da publicação também passou de duas consultas para uma. As contagens excluem autorização, evento e controle da transação. Não há cache de permissões.
- O [teste de regressão](../../backend/test/setlists.integration.test.ts) detectou três consultas e duas linhas de membros em um grupo de duas pessoas antes das respectivas correções. Ele confere a leitura por músico e administrador após uma alteração ainda não publicada.

Validação complementar em 16/12/2026 — passaram os 1.063 testes do backend em 110 arquivos com PostgreSQL temporário e os três testes do gerador de carga. Lint, verificação de tipos, build do backend e `pnpm deps:check` passaram.

## Comparação sob a mesma carga

Cada linha traz os três p95 em ms, na ordem das execuções. O [roteiro](../../tooling/performance/README.md) foi executado três vezes na base e depois três vezes com as correções, sem alterar a suíte. Foram 24.570 leituras por etapa, **49.140 no total, zero erros HTTP** e 90 aquecimentos excluídos. Os relatórios incluem p50, p95, p99 e contagens.

| Etapa | Simultâneos | Biblioteca | Repertório | Download |
|---|---:|---:|---:|---:|
| Antes | 10 | 54 / 77 / 41 | 42 / 78 / 39 | 33 / 51 / 36 |
| Depois | 10 | 61 / 60 / 52 | 27 / 26 / 27 | 27 / 32 / 30 |
| Antes | 50 | 150 / 286 / 130 | 204 / 361 / 200 | 171 / 186 / 159 |
| Depois | 50 | 166 / 149 / 156 | 107 / 128 / 101 | 125 / 116 / 120 |
| Antes | 100 | 229 / 477 / 192 | 403 / 537 / 406 | 330 / 317 / 308 |
| Depois | 100 | 240 / 222 / 217 | 239 / 228 / 215 | 225 / 258 / 217 |
| Antes | 250 | 530 / 1181 / 507 | 941 / 1149 / 937 | 784 / 880 / 756 |
| Depois | 250 | 536 / 540 / 589 | 478 / 486 / 463 | 506 / 557 / 538 |
| Antes | 500 | 947 / 1692 / 810 | 1807 / 2282 / 1909 | 1697 / 1559 / 1628 |
| Depois | 500 | 1002 / 933 / 956 | 983 / 918 / 869 | 994 / 1178 / 1073 |

Antes da correção — [rodada 1](../../tooling/performance/reports/setlists-4737fc8/before-1.json), [rodada 2](../../tooling/performance/reports/setlists-4737fc8/before-2.json), [rodada 3](../../tooling/performance/reports/setlists-4737fc8/before-3.json).

Depois da correção — [rodada 1](../../tooling/performance/reports/setlists-4737fc8/after-1.json), [rodada 2](../../tooling/performance/reports/setlists-4737fc8/after-2.json), [rodada 3](../../tooling/performance/reports/setlists-4737fc8/after-3.json).

A segunda rodada inicial também mostrou variação na biblioteca (477 ms). A mediana resume a variação entre execuções e não equivale ao p95 agregado. As duas mudanças foram medidas juntas. A diferença observada inclui variações de carga da máquina. Com 500 participantes o repertório ainda chegou a 983 ms após a correção.

## Histórico anterior ao reteste

**Resultado de 16/12/2026 em 257bc42.** O repertório excedeu a meta de 500 ms em duas das três execuções com 100 participantes. Biblioteca e download ficaram abaixo dela nas três execuções nesse patamar. Ainda não considero o [RNF03](../product/REQUIREMENTS.md) demonstrado. A abertura local em até dois segundos exige medição em aparelho de referência.

## Tempo até consumir a resposta

Cada célula mostra os três p95 em milissegundos, na ordem dos relatórios. Os números são separados por execução para preservar a variação entre rodadas.

| Pessoas simultâneas | Biblioteca | Repertório | Download |
|---:|---:|---:|---:|
| 10 | 48 / 47 / 56 | 51 / 52 / 59 | 38 / 37 / 44 |
| 50 | 149 / 152 / 148 | 232 / 239 / 261 | 175 / 181 / 177 |
| **100** | **226 / 212 / 246** | **507 / 494 / 527** | **361 / 353 / 391** |
| 250 | 548 / 552 / 615 | 1.142 / 1.151 / 1.211 | 945 / 917 / 1.006 |
| 500 | 965 / 988 / 961 | 2.170 / 2.180 / 2.310 | 1.893 / 1.854 / 1.831 |

Foram 24.570 leituras medidas, 45 aquecimentos excluídos, zero erros e 900 observações por operação no patamar de 100. O critério HTTP foi resposta 200 com corpo não vazio. A suíte não valida o conteúdo de cada resposta, a navegação e a gravação no celular. Resultados completos com p50, p95 e p99 em [rodada 1](../../tooling/performance/reports/run-1.json), [rodada 2](../../tooling/performance/reports/run-2.json) e [rodada 3](../../tooling/performance/reports/run-3.json).

## O que o ensaio representa

Node 22.23.4, PostgreSQL 17.7, Linux, API NestJS e clientes no mesmo processo, banco na mesma estação. Cada rodada usa um cluster temporário, 500 identidades sintéticas e um único evento com 20 itens. O [roteiro reproduzível](../../tooling/performance/README.md) usa chamadas autenticadas reais em loopback. As inscrições são preparadas fora da medição. A autenticação sintética, limites de tentativas de teste, logs em memória, catálogo pequeno e compartilhamento de CPU diferem da produção. Não foi enviada carga à Fly.

O relógio inclui o custo do gerador de carga, transporte local e consumo do corpo. O teste não inclui proxy público, TLS, internet móvel ou banco gerenciado. Os cenários de 250 e 500 medem pressão em rajadas. Não definem limite de contas, plano comercial nem capacidade do ambiente publicado.

## Investigação recomendada

1. Separar gerador e API em processos locais e comparar duração do cliente com a duração do servidor. Medir tempo de espera por conexão do banco e quantidade de consultas por rota, em agregados.
2. Repetir com grupos e repertórios diferentes, coordenadores e leitores, catálogo maior e banco PostgreSQL 18. Comparar sob a mesma carga e manter os três relatórios de referência. Testar a pressão de downloads separadamente.
3. Para aceitar o piloto, apresentar resultados por operação em 100 participantes e medir no aparelho o intervalo entre toque e primeira cifra utilizável após reinício sem rede. Guardar modelo, SO, versão, tamanho, estado da rede e amostras. Não calcular o percentil mensal pela média de percentis.
