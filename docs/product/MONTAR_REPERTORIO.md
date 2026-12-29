# Montar repertório da missa — especificação

**Situação: proposta em estudo, ainda não aprovada para implementação.** O usuário pediu em 28/12/2026 para guardar este documento e pensar melhor a funcionalidade depois. Nada aqui existe no app, e as decisões da seção 3 seguem em aberto.

Escrita em 28/12/2026, a partir do pedido do usuário. Código conferido em `4b1601a`.

Os identificadores abaixo (BR64 a BR67, RF54 a RF56, ADR-056, DEM-150 a DEM-155) eram os próximos livres em 28/12/2026, depois do tipo de evento Casamento, e não estão reservados. Confira antes de usar.

## 1. Objetivo

A coordenação toca em "Montar repertório" num evento de missa e recebe um rascunho completo, com músicas que o grupo já toca, ligadas ao Evangelho e ao tempo litúrgico. Ela revisa, troca o que quiser, salva e publica como hoje.

É um ponto de partida. A escolha continua sendo do ministério, e nada é salvo nem publicado sozinho.

**Fora do escopo**

- Escolher o salmo, que depende da liturgia do dia.
- Guardar ou mostrar o texto das leituras.
- Evangelho dos dias de semana. Neles, valem o tempo e o hábito do grupo.
- Mais de uma música por momento. A pessoa acrescenta à mão.
- IA no momento da escolha.
- Tom sugerido pela voz de quem canta (BR54).

## 2. O que já existe e o que falta

| Já existe | Onde |
|---|---|
| Sugestão de até 5 músicas por momento, conforme o tempo | `suggestSongs`, em `packages/domain/src/suggestions` |
| Momentos da missa, sem o Glória quando ele não cabe | `massMoments`, em `packages/domain/src/liturgy` |
| Celebração da noite da véspera, em `LiturgicalDay.evening` | `packages/domain/src/liturgy/calendar.ts` |
| Rascunho local, revisado antes de salvar | `useSetlistEditor`, em `packages/app-core` |
| Correção de marcações pela moderação, com auditoria | `PUT /moderation/songs/{songId}/tags` |
| Histórico das músicas publicadas por evento | `setlist_revisions` e `setlist_revision_items` |

**Falta:** temas do Evangelho, nas datas e nas músicas; a regra do horário da missa da noite; a leitura do histórico do ministério; a montagem da missa inteira; as telas.

**Limitação atual:** em `suggestSongs`, o empate se resolve pela ordem alfabética do título. Montar a missa só com ele repetiria quase as mesmas músicas.

## 3. Decisões

**Definidas pelo usuário em 28/12/2026**

- A base é o que o grupo já sabe tocar.
- Entrada, Aclamação, Ofertório, Comunhão e Final seguem principalmente o Evangelho.
- Ato penitencial e Glória seguem o tempo litúrgico, se houver música marcada para ele.
- Santo e Cordeiro podem ser os mesmos em tempos distintos.
- Os temas são revisados pelo usuário e pelos moderadores atuais.

**A confirmar antes de implementar**

| # | Pergunta | Proposta |
|---|---|---|
| D1 | A partir de que horário a missa da véspera usa o Evangelho do dia seguinte? | 16h, no fuso do evento, com troca manual na tela |
| D2 | De onde vem a citação do Evangelho? | Moderador digita e outro confere no Diretório da Liturgia da CNBB. Só a citação, sem o texto (relacionada à DEM-005) |
| D3 | Como tratar o Amém e a Ação de graças? | Amém como o Santo; Ação de graças pelo Evangelho |
| D4 | O que é uma música conhecida? | Publicada pelo ministério nos últimos 24 meses ou indicada na lista do grupo |
| D5 | A lista de temas está boa? | A da seção 5, depois do teste da seção 11 |

## 4. Regras de negócio

### BR64 — Montagem

1. Vale só para evento do tipo missa, agendado, no espaço de um ministério ou no espaço pessoal. Pede a mesma capacidade de editar o repertório (BR02), conferida no servidor. Convidado (BR62) não monta.
2. A proposta entra como edição local do rascunho. Só vai ao servidor quando a pessoa salva.
3. Num repertório que já tem músicas, preenche só os momentos vazios. Nunca troca nem remove o que está lá.
4. Entram só músicas publicadas, marcadas para o momento e compatíveis com o tempo. Versões do tipo riff não entram.
5. Uma música e as versões dela (BR58) contam como uma só. Nenhuma se repete na mesma proposta.
6. O salmo fica vazio, com o aviso "Escolha conforme a liturgia do dia".
7. Na data do Tríduo Pascal (`season` igual a `triduum`), a ação não aparece: essas celebrações têm rito próprio.
8. As mesmas entradas geram sempre a mesma proposta. Cada música traz os motivos da escolha.
9. Esta regra amplia a BR09 e mantém a escolha determinística, sem IA.

### BR65 — Critério de cada momento

Primeiro ficam só as conhecidas. Depois, cada critério desempata o anterior.

| Momento | Ordem dos critérios |
|---|---|
| Entrada, Aclamação, Ofertório, Comunhão, Ação de graças, Final | 1. mais temas em comum com o Evangelho; 2. marcada para o tempo; 3. não usada nos 28 dias anteriores; 4. usada há mais tempo; 5. título; 6. id |
| Ato penitencial, Glória | 1. marcada para o tempo; 2. não usada nos 28 dias anteriores; 3. usada há mais tempo; 4. título; 5. id |
| Santo, Amém, Cordeiro | 1. mais usada pelo grupo nesse momento em 12 meses; 2. usada mais recentemente; 3. título; 4. id |

- **Descanso:** a música usada nos 14 dias anteriores ao evento só entra se não houver outra conhecida para o momento. Não vale para Santo, Amém e Cordeiro.
- **Conhecida e nunca publicada** (só indicada na lista) conta como a usada há mais tempo.
- **Aclamação na Quaresma:** só entra música marcada expressamente para a Quaresma. Uma sem tempo marcado pode ter Aleluia.
- **Momento com menos opções escolhe primeiro**, para uma música de vários momentos não esvaziar outro. Empate segue a ordem do rito.
- **Sem conhecida:** o momento fica vazio, e a tela oferece até 3 músicas novas para o grupo.
- **Sem combinar com o Evangelho:** entra a melhor conhecida. Se houver uma música nova com tema em comum, ela aparece abaixo como "Combina com o Evangelho, nova para vocês". Nunca entra sozinha.
- **Tom e capotraste:** os da última publicação do ministério. Sem ela, o tom original e nenhum capotraste.
- **Versão:** a última que o ministério publicou, se continuar publicada e servir ao momento e ao tempo. Senão, a principal; se ela também não servir, a primeira por título e id.

### BR66 — Evangelho e temas

1. Cada data litúrgica com Evangelho cadastrado tem uma citação e de 1 a 4 temas da lista.
2. Uma pessoa da moderação propõe e outra confere. Quem propôs ou editou por último não pode conferir.
3. Editar uma data conferida a devolve para conferência.
4. Só datas conferidas entram na montagem. Sem elas, os momentos do Evangelho seguem a partir do segundo critério, e a tela avisa.
5. A música da missa tem de 0 a 3 temas, marcados por um moderador. "Sem tema" é uma resposta válida e diferente de "ainda não analisada".
6. Desmarcar a categoria Missa apaga os temas, como já ocorre com momentos e tempos (BR23).
7. Marcar ou mudar temas de música ou data gera registro de auditoria.
8. Temas propostos por IA ficam à parte, identificados, e não valem até um moderador aprovar.

### BR67 — Data usada

1. A data é a local do evento, no fuso dele.
2. Se o dia tem `evening` e a missa começa a partir do horário de D1, vale a celebração da noite: Evangelho e tempo do dia seguinte. O Glória segue `evening.gloria`.
3. A tela mostra a celebração usada e permite trocar entre a do dia e a da noite.
4. Num evento com várias datas (BR39), vale a data aberta. Se as datas levarem a celebrações diferentes, a tela avisa, porque o repertório é um só.

## 5. Temas

Lista fechada, com código em inglês e nome em `packages/i18n`. São 30, o limite combinado.

| Grupo | Temas |
|---|---|
| Vida com Deus | fé, oração, conversão, perdão, confiança, vigilância |
| Jesus | encarnação, luz, bom pastor, pão da vida, água viva, cruz, ressurreição, realeza |
| Discipulado | chamado, missão, serviço, humildade, seguimento, Palavra |
| Comunidade | amor ao próximo, partilha, unidade, justiça e pobres, família |
| Outros | cura, Espírito Santo, Maria, Reino de Deus, esperança |

"Encarnação" e "família" entraram depois da primeira lista: faltavam temas para o Natal e a Sagrada Família.

No código, use `GospelTheme` e `gospelThemes`. `SongTheme` já é o nome das categorias (Missa, Animação, Adoração).

## 6. Dados

Uma migração nova, com os nomes finais a cargo da implementação.

**`songs`**

- `gospel_themes text[]`, nulo por padrão. Nulo é "ainda não analisada"; vazio é "sem tema".
- `CHECK` com os códigos da lista, no máximo 3 temas e só com a categoria `mass`.

**`gospel_days`**

| Coluna | Regra |
|---|---|
| `date` | chave; data litúrgica, não a data do evento |
| `citation` | de 1 a 60 caracteres |
| `themes` | de 1 a 4, da lista |
| `edited_by`, `edited_at` | última edição |
| `reviewed_by`, `reviewed_at` | nulos até a conferência; `reviewed_by` diferente de `edited_by` |
| `version` | concorrência otimista, com `If-Match` |

A chave é a data, e não o ciclo A, B ou C, porque o calendário do app ainda não tem as transferências do Brasil (DEM-017). O cadastro começa pelo período até 27/11/2027, fim do Ano B.

**`song_gospel_theme_proposals`**

- `song_id`, `themes`, `source`, `created_at`. A linha sai quando o moderador decide.

**`ministry_known_songs`**

- `ministry_id`, `song_id`, `added_by`, `added_at`. É a lista que o grupo indica. Apagada com o ministério.

**`audit_events`**

- Ações novas para temas de música e para Evangelho. A restrição da tabela lista as ações aceitas e precisa mudar junto.

**Histórico:** lido da última revisão publicada de cada evento de missa do ministério. Não conta evento cancelado nem posterior ao que está sendo montado. Num evento com várias datas, vale a mais recente antes dele. O histórico de um ministério nunca influencia nem aparece para outro.

## 7. API

Atualizar `backend/openapi.yaml`, hoje em 0.44.0.

| Rota | Uso |
|---|---|
| `POST /events/{eventId}/setlist/proposal` | Calcula a proposta. Não grava nada |
| `GET` e `PUT /ministries/{ministryId}/known-songs` | Lista de músicas conhecidas |
| `GET /moderation/gospel-days?from&to` | Datas, com a situação de cada uma |
| `PUT /moderation/gospel-days/{date}` | Propõe ou edita |
| `POST /moderation/gospel-days/{date}/review` | Confere |
| `GET /moderation/gospel-themes/queue` | Músicas da missa ainda sem análise |
| `PUT /moderation/songs/{songId}/gospel-themes` | Marca, aprova ou define "sem tema" |

Os temas têm rota própria. Assim, um app antigo que grava momentos e tempos em `/tags` não apaga os temas. A aprovação de uma nova versão da música também os mantém.

**Pedido da proposta**

```json
{
  "date": "2027-02-13",
  "mass": "evening",
  "kept": [{ "moment": "holy", "songId": "…" }],
  "rejected": ["…"]
}
```

- `date` é uma das datas do evento. `mass` é `day`, `evening` ou ausente; ausente, o servidor aplica a BR67.
- `kept` traz as músicas que já estão no rascunho local, com o momento de cada uma, ou `null`. Os momentos presentes não são preenchidos.
- `rejected` traz as músicas trocadas nesta sessão da tela, que não voltam.

**Resposta**

```json
{
  "celebration": "1º Domingo da Quaresma",
  "mass": "evening",
  "gospel": { "citation": "…", "themes": ["conversion"] },
  "moments": [
    {
      "moment": "entrance",
      "choice": {
        "song": {},
        "songVersionId": "…",
        "eventKey": "G",
        "capo": 0,
        "reasons": [
          { "type": "gospel", "themes": ["conversion"] },
          { "type": "season", "season": "lent" },
          { "type": "last-played", "date": "2026-11-15" }
        ]
      },
      "others": [],
      "newForMinistry": []
    }
  ],
  "notices": ["psalm-by-hand"]
}
```

- `gospel` é nulo sem data conferida.
- `others` traz até 4 conhecidas, na ordem da BR65. `newForMinistry` traz até 3.
- Motivos e avisos são códigos. O texto fica em `packages/i18n`.
- Outros avisos: `gospel-not-reviewed`, `calendar-not-reviewed`, `dates-differ`, `no-known-songs`.

## 8. Arquitetura

Registrar no ADR-056 antes de implementar.

- **`packages/domain`:** função pura `proposeMassSetlist`, que recebe momentos, dia, Evangelho, músicas, histórico e data. Sem relógio nem banco. `suggestSongs` continua atendendo a escolha manual.
- **`backend`:** caso de uso que confere a permissão, busca os dados por portas e chama o domínio. O histórico vem do módulo de repertórios; músicas e temas, do catálogo; Evangelho, da liturgia. Sem import interno entre módulos.
- **`packages/api-client`:** porta, cliente HTTP e mock. O mock usa a mesma função do domínio e dados identificados como fictícios.
- **`packages/app-core`:** `useMassProposal`, sobre o `useSetlistEditor`. As músicas aceitas entram pela ação `insert-by-moment`, com `itemKey` nova.
- **`apps/web` e `apps/mobile`:** só telas.

Sem dependência nova. Publicar o servidor antes dos clientes.

## 9. Telas

### Montar repertório (web e app)

1. No repertório da missa, o botão "Montar repertório". Com músicas já escolhidas, "Completar repertório".
2. A tela mostra a celebração, a citação e os temas. A troca entre missa do dia e da noite aparece quando as duas existem.
3. Cada momento traz a música, o tom e uma linha com o motivo:
   - "Fala de conversão, como o Evangelho"
   - "Própria da Quaresma"
   - "Vocês tocaram em 15 de novembro"
   - "O Santo que vocês mais tocam"
4. Ações de cada música: "Trocar", com as outras opções e a busca manual, "Ouvir", se houver link, e "Tirar".
5. No fim, "Usar no repertório" leva ao editor atual, com o aviso de que ainda falta salvar.

Estados: carregando, sem rede (a montagem pede conexão), erro com nova tentativa, sem músicas conhecidas e momento sem opção.

### Primeiro uso

Com menos de 10 músicas conhecidas, a tela convida a escolher músicas que o grupo já toca, separadas por momento. Dá para pular; nesse caso, a proposta vem com momentos vazios e opções novas. A mesma lista fica no ministério, para editar depois.

### Moderação

- **Evangelhos:** lista por data, com "Falta cadastrar", "Falta conferir" e "Conferido".
- **Temas das músicas:** fila com Entrada e Comunhão primeiro e, em cada grupo, as mais publicadas na plataforma. A ordem não mostra números nem ministérios. Cada música tem prévia da letra, proposta da IA se houver, até 3 temas e "Sem tema".

Botões, alvos de toque, contraste e leitor de tela seguem o design system. O motivo nunca depende só de cor.

## 10. Requisitos e critérios de aceite

### RF54 — Montar o repertório da missa

- [ ] Um evento de missa sem músicas recebe proposta para todos os momentos do dia, menos o salmo.
- [ ] No Advento e nos domingos da Quaresma, o Glória não aparece.
- [ ] Entre duas conhecidas para a Comunhão, vence a que tem mais temas em comum com o Evangelho, mesmo que a outra seja própria do tempo.
- [ ] No Ato penitencial, vence a marcada para o tempo; sem nenhuma, entra uma conhecida sem tempo marcado.
- [ ] O Santo mais usado pelo grupo aparece mesmo que tenha sido tocado no domingo anterior.
- [ ] Na Quaresma, uma aclamação sem tempo marcado nunca é proposta.
- [ ] Uma música nova para o grupo nunca entra sozinha.
- [ ] Duas versões da mesma música nunca aparecem na mesma proposta.
- [ ] Um repertório com Entrada escolhida mantém a Entrada e recebe os outros momentos.
- [ ] Sábado às 19h usa o Evangelho do domingo; sábado às 9h, não.
- [ ] Fechar a tela sem usar a proposta não muda o rascunho no servidor.
- [ ] A mesma entrada gera a mesma resposta duas vezes.
- [ ] Quem não pode editar o repertório, inclusive convidado e membro de outro ministério, recebe recusa do servidor.
- [ ] Nenhum dado do histórico de um ministério aparece para outro.

### RF55 — Evangelhos e temas pela moderação

- [ ] Quem editou por último não consegue conferir a própria data.
- [ ] Editar uma data conferida a tira da montagem até nova conferência.
- [ ] O quarto tema de uma música é recusado na tela, na API e no banco.
- [ ] "Sem tema" tira a música da fila.
- [ ] Gravar momentos e tempos por um app antigo não apaga os temas.
- [ ] Aprovar uma nova versão da música mantém os temas.
- [ ] Uma proposta de IA não aprovada não influencia a montagem.
- [ ] Cada mudança aparece na auditoria.

### RF56 — Músicas que o grupo conhece

- [ ] Um ministério sem histórico indica músicas e recebe proposta com elas.
- [ ] Só quem edita repertórios muda a lista; os outros membros não.

### Testes

- Domínio com TDD, uma tabela de casos por momento.
- HTTP em PostgreSQL: permissão, isolamento, conferência por duas pessoas e concorrência.
- Jornada da web com axe e testes de tela no app.
- Conferência num aparelho Android antes do lançamento.
- Desempenho: proposta em até 1 segundo no servidor (p95), com o acervo de produção. Meta inicial, a medir.

## 11. Antes de programar

1. Escolher 4 domingos e 30 músicas que o usuário conhece.
2. Cada moderador marca os temas sozinho, sem ver os dos outros.
3. Comparar. Se menos de 70% das músicas tiverem ao menos um tema igual entre todos, rever a lista. O número é um ponto de partida.
4. Montar os 4 repertórios à mão, pela BR65.
5. Perguntar a quem coordena quantas músicas manteria.

Também contar, em produção, as músicas publicadas por momento e tempo. Momento com poucas opções vira prioridade de cadastro.

## 12. Etapas

| Demanda | Entrega | Depende de |
|---|---|---|
| DEM-150 | Teste da seção 11 e decisões D1 a D5 | — |
| DEM-151 | Temas no domínio, no banco, na API e na moderação | DEM-150 |
| DEM-152 | Evangelhos: cadastro e conferência | DEM-150 |
| DEM-153 | `proposeMassSetlist`, histórico, músicas conhecidas e API | DEM-151, DEM-152 |
| DEM-154 | Telas na web e no app | DEM-153 |
| DEM-155 | Medição | DEM-154 |

A marcação começa assim que DEM-151 e DEM-152 estiverem em produção, enquanto o resto é feito.

**Condições para lançar**

- Evangelhos conferidos para, pelo menos, os 3 meses seguintes.
- Todas as músicas de Entrada e Comunhão analisadas.
- Avisos de calendário não revisado visíveis enquanto a DEM-017 estiver aberta.

**Medição:** percentual das músicas propostas que chegam ao repertório publicado. Pede registrar, em cada item, se veio da montagem. Mostrar só totais, como na BR57, e avaliar o impacto no aviso de privacidade antes.

## 13. Riscos

| Risco | Cuidado |
|---|---|
| Marcar o acervo demora mais que programar | Fila por prioridade; música sem análise ainda entra pelo tempo |
| Temas amplos demais tiram o sentido da sugestão | Máximo de 3 por música e teste entre moderadores |
| Data do Brasil diferente da calculada (Epifania, Ascensão) | Evangelho cadastrado por data e aviso na tela; resolver com a DEM-017 |
| Natal e outras missas com leituras próprias por horário | Uma citação por data nesta versão; a coordenação confere |
| Grupo pequeno recebe sempre as mesmas | Descanso de 14 e 28 dias e opções novas |
| Letras enviadas a um serviço de IA | Decidir antes se só título e artista bastam |

## 14. Documentos a atualizar

`BUSINESS_RULES.md` (BR09, BR21 e as novas), `REQUIREMENTS.md`, `DECISIONS.md`, `ARCHITECTURE.md` (ADR-056), `DATA_MODEL.md`, `BACKLOG.md`, `GUIA_DE_USO.md` e `backend/openapi.yaml`.

## 15. Pedido para o Claude no VS Code

```text
Leia docs/product/MONTAR_REPERTORIO.md e o AGENTS.md. Não implemente ainda.
1. Confira se os identificadores BR, RF, ADR e DEM citados continuam livres.
2. Aponte o que na especificação conflita com o código atual da develop.
3. Pergunte o que falta decidir em D1 a D5.
4. Depois das respostas, escreva o ADR-056 e um plano da DEM-151, em etapas pequenas e com TDD.
Não invente citações nem dados litúrgicos: use dados fictícios identificados nos testes.
```
