# Desempenho da jornada musical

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
2. Inspecionar [leitura do repertório](../../backend/src/setlists/application/setlists.ts) e [acesso PostgreSQL](../../backend/src/setlists/infrastructure/postgres-setlists.ts). A transação busca evento, capacidades, rascunho conforme acesso e revisão publicada. É uma hipótese de custo a medir. Não retirar autorização nem isolamento da transação para ganhar tempo.
3. Repetir com grupos e repertórios diferentes, coordenadores e leitores, catálogo maior e banco PostgreSQL 18. Comparar sob a mesma carga e manter os três relatórios de referência. Testar a pressão de downloads separadamente.
4. Para aceitar o piloto, apresentar resultados por operação em 100 participantes e medir no aparelho o intervalo entre toque e primeira cifra utilizável após reinício sem rede. Guardar modelo, SO, versão, tamanho, estado da rede e amostras. Não calcular o percentil mensal pela média de percentis.
