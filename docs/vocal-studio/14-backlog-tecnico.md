# 14. Backlog técnico

As demandas aprovadas ou prontas para começar também estão no [backlog principal](../BACKLOG.md). As demais ganham número quando forem aprovadas.

| Ordem | ID | Demanda | Fase | Tamanho | Bloqueio |
|---:|---|---|---:|---|---|
| 1 | DEM-104 | Aquecimento respeita o teto | 0 | P | Merge do PR #114 |
| 2 | DEM-105 | Exercício guiado por som | 1 | M | Merge do PR #115 e aparelho |
| 3 | DEM-106 | Dar o tom no modo músico | 1 | P | DEM-105 |
| 4 | DEM-107 | Treino vocal na web sem rede | 1 | M | Mudança da ADR-021 |
| 5 | DEM-108 | Microfone no Treino vocal: BR26, texto do iOS, política, inventário de dados e lojas | 2 | P | Nenhum; vai junto com a DEM-109 |
| 6 | DEM-109 | Análise de voz em `chords/voice` e captura comum em `app-core` | 2 | M | Vozes para validar |
| 7 | — | Desaquecimento de 3 minutos | 1 | P | Revisão profissional |
| 8 | — | Metrônomo e bordão | 1 | M | — |
| 9 | — | Minha extensão, medida ou à mão | 2 | M | DEM-109 |
| 10 | — | Ache a nota e Segure a nota | 2 | M | DEM-109 |
| 11 | — | Retorno no exercício guiado | 2 | M | DEM-109 |
| 12 | — | Novos exercícios e trilhas | 2 | M | Revisão profissional |
| 13 | — | Extensão da melodia na versão da música | 3 | M | Decisão 2 |
| 14 | — | Sugerir tom e capotraste | 3 | M | Item 13 |
| 15 | — | Aquecer para este repertório | 3 | P | Itens 9 e 13 |
| 16 | — | Graus e intervalos | 2 | M | — |
| 17 | — | Treino de terça | 4 | M | Item 11 |
| 18 | — | Naipe por música | 4 | M | Plano do ministério |

## Aceite das próximas

**DEM-106, dar o tom.** No modo músico, web e app, um botão toca o acorde do tom de leitura por 2 segundos. Considera tom pessoal e capotraste: soa o que a voz canta, não a forma do violão. Funciona no repertório baixado, sem rede. Um segundo toque cala. Rótulo para leitor de tela com o tom por extenso.

**DEM-107, sem rede na web.** `/vocal` e os exercícios abrem com a rede cortada e o navegador reiniciado, depois de uma visita com conexão. Nenhum dado de conta entra no cache.

**DEM-109, análise de voz.** Os testes repetem as medições da [auditoria](01-auditoria-tecnica.md): vibrato de ±60 cents a 5 dB com ao menos 85% de leitura; nenhuma leitura de ruído puro; erro por nota de até 10 cents nos sinais sintéticos. Os testes do afinador não mudam.
