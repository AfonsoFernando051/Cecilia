# Aceite dos eventos recorrentes (DEM-071)

Auditoria e homologação da repetição de eventos (RF42, BR42, BR43, [ADR-043](../architecture/ARCHITECTURE.md)) entre 16 e 20/12/2026, na branch `test/recurring-events-acceptance`, sobre a `develop` 24705f6. Este documento diz o que foi executado em cada camada. Teste de unidade, mock ou bundle exportado não homologa plataforma.

## O que está aprovado

As modalidades do BR42, e só elas, foram testadas:

- diária, semanal (um ou mais dias), mensal (por dia ou por posição: primeiro, segundo, terceiro, quarto ou último) e anual, a cada 1 a 99 unidades;
- fim: nunca, numa data ou depois de 1 a 500 vezes;
- missa, ensaio, louvor e adoração e resenha/fraternidade. O retiro e a novena não se repetem.

Fora do escopo, por não estarem aprovados: feriados ou exceções automáticas, mais de uma posição por mês, regra que muda o passado e transferência da repetição para outro ministério.

## Dois eventos parecidos, dois comportamentos

| | Várias datas (BR39) | Repetição (BR42) |
|---|---|---|
| Repertório | Um só, para todas as datas | Um por data |
| Publicar, revisar, baixar, exportar e compartilhar | Vale para todas | Vale só para a data |
| Título | Muda em todas | "Só esta data" ou "Esta e as seguintes" |
| Lembrete de publicar | Para de sair em todas quando publicado | Olha o repertório de cada data |

## Matriz de cenários

✅ passou · ⬜ a camada tem a função, mas nenhum teste dela percorre o cenário com uma repetição · — não se aplica à camada. "Web" é a jornada em navegador contra a API real ou a demonstração; "App" é o app com as telas e rotas de verdade, no ambiente de teste do Android, contra a API real.

| Cenário | Domínio | API + PostgreSQL | Web | App |
|---|:-:|:-:|:-:|:-:|
| Diária | ✅ | ✅ | ⬜ | ✅ |
| Semanal, num só dia | ✅ | ✅ | ✅ | ⬜ |
| Semanal, em mais de um dia | ✅ | ✅ | ⬜ | ⬜ |
| Mensal por dia e em cada posição (do primeiro ao último domingo) | ✅ | ✅ | ⬜ | ⬜ |
| Anual | ✅ | ✅ | ⬜ | ⬜ |
| Intervalos (a cada 2, 3 ou 11) | ✅ | ✅ | ⬜ | ⬜ |
| Meses de 28, 29, 30 e 31 dias e ano bissexto | ✅ | ✅ | — | — |
| Virada de mês e de ano | ✅ | ✅ | — | — |
| Fim numa data, depois de N vezes e sem fim | ✅ | ✅ | ⬜ | ⬜ |
| Fuso diferente do servidor e horário de verão | ✅ | ✅ | — | — |
| Janela de 90 dias e próxima ocorrência distante | ✅ | ✅ | — | — |
| Datas previstas no calendário | ✅ | — | ✅ | ⬜ |
| Rotina repetida ou em paralelo, sem duplicar | — | ✅ | — | — |
| "Só esta data" | ✅ | ✅ | ✅ | ⬜ |
| "Esta e as seguintes", com outro horário | ✅ | ✅ | ✅ | ✅ |
| "Esta e as seguintes", com outro local | ✅ | ✅ | ⬜ | ⬜ |
| "Encerrar a repetição" | ✅ | ✅ | ✅ | ⬜ |
| Cancelar e finalizar uma ocorrência | — | ✅ | ⬜ | ⬜ |
| Passado, ocorrência em andamento e repertório preservados | ✅ | ✅ | — | — |
| Mudanças ao mesmo tempo (`If-Match`) | — | ✅ | — | — |
| Falha no meio da mudança desfaz tudo (transação) | — | ✅ | — | — |
| Publicar cada data à parte | — | ✅ | ✅ | ✅ |
| Nova revisão numa só data | — | ✅ | ⬜ | ⬜ |
| Cópia offline por data | — | ✅ | ⬜ | ✅ |
| PDF e PowerPoint por data | — | ✅ | ⬜ | ⬜ |
| Link compartilhado por data | — | ✅ | ⬜ | ⬜ |
| Lembrete de publicar por data (BR44) | — | ✅ | — | — |
| Permissão (403) e isolamento entre ministérios | — | ✅ | ⬜ | ⬜ |

O ⬜ da web e do app é falta de jornada, não falha conhecida: os componentes têm testes de unidade, e a regra é do servidor.

Aplicar uma playlist copia as músicas para o rascunho local e o salva como qualquer rascunho (BR34). Não há regra própria da repetição; o caso é coberto pelos testes do `app-core`.

## Plataformas

| Plataforma | Resultado | Evidência |
|---|---|---|
| API com PostgreSQL 17 | ✅ | `pnpm --filter @missa/backend test:integration` |
| Chromium | ✅ | `e2e-real/recurrence.spec.ts` em 390 e 1440 px, com axe; `e2e/recurrence.spec.ts` |
| Firefox | ✅ | As mesmas jornadas |
| WebKit | CI | A estação não tem as bibliotecas do WebKit. A CI do PR roda as jornadas nele. WebKit não equivale ao Safari do iPhone. |
| App no ambiente de teste do Android, contra a API real | ✅ | `integration/event-recurrence.integration.test.tsx` |
| Aparelho Android | ⬜ | Precisa de um APK desta revisão e do aparelho |
| iOS (simulador ou aparelho) | ⬜ | Não há Mac nem aparelho disponível |

**A repetição não está homologada em aparelho.** O roteiro está no fim.

## Falhas encontradas e corrigidas

| Demanda | Severidade | O que acontecia | Teste que reproduz |
|---|---|---|---|
| DEM-087 | S2 | No dia em que o horário de verão começa, a hora que não existe caía antes do salto: 00:30 em Santiago virava 23:30 do dia anterior, e a ocorrência mudava de dia. Não afeta os fusos do Brasil, sem horário de verão desde 2019. | `local-time.test.ts`, `recurrence.test.ts`, `event-recurrences-calendar` |
| DEM-088 | S2 | Salvar "Só esta data" sem mudar nada separava a ocorrência da regra, em silêncio, e a próxima mudança da repetição a pulava. | `events.test.ts`, `event-recurrences-changes`, `mock-recurrences.test.ts` |
| DEM-089 | S3 | A próxima ocorrência só era procurada até 10 anos à frente. Uma regra a cada 11 anos, ou o 29 de fevereiro a cada 3, era dada por concluída e saía do calendário. | `recurrence.test.ts`, `event-recurrences-calendar` |

## Como repetir

```sh
export TEST_DATABASE_URL=postgresql://missa:missa@127.0.0.1:5432/missa_test
pnpm --filter @missa/domain test
pnpm --filter @missa/backend test:integration
pnpm --filter @missa/mobile test:integration
cd apps/web
pnpm test:e2e:real recurrence.spec.ts --browser=firefox
NEXT_PUBLIC_API_MODE=demo NEXT_DIST_DIR=.next-e2e pnpm build
NEXT_DIST_DIR=.next-e2e pnpm test:e2e recurrence.spec.ts --browser=firefox
```

Cada execução da API cria o próprio schema no banco de teste. Na primeira execução do app, com o cache do Jest vazio, só abrir o app pode passar de 50 s dos 60 s do teste; rode de novo antes de investigar.

## Roteiro em aparelho

1. Crie uma missa que se repete toda semana e confira a agenda e o calendário, inclusive as datas previstas depois de 90 dias.
2. Publique o repertório da primeira data e confira que a segunda continua sem repertório.
3. Baixe a primeira data, feche o app, ligue o modo avião, reabra e toque.
4. Em "Só esta data", mude o título de uma ocorrência. Em "Esta e as seguintes", mude o horário a partir de uma data anterior a ela: a editada à parte não muda.
5. Encerre a repetição numa data com repertório e confira que ela fica como evento avulso.
6. Com os avisos ativados, confira que o lembrete de publicar chega só para as datas sem repertório publicado.
