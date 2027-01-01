# Templates de momentos — especificação

**Situação: regras aprovadas pelo usuário em 29/12/2026 (D1 a D5, seção 3).** Decisões técnicas no [ADR-059](../architecture/ARCHITECTURE.md). Estão implementadas a DEM-162, dos momentos vazios, a DEM-163, dos templates privados no retiro e no casamento, a DEM-164, do ensaio com momentos, e a DEM-165, do ensaio que vira evento; a DEM-166 ainda não existe no app.

Escrita em 29/12/2026, a partir do pedido do usuário. Código conferido na `develop`, em `a9c1fc3`.

Os identificadores abaixo (BR73 a BR78, RF61 a RF64, ADR-059, DEM-162 a DEM-166) eram os próximos livres em 29/12/2026, contando os branches abertos, e não estão reservados. Confira antes de usar.

## 1. Objetivo

Quem prepara um retiro, um casamento ou um ensaio parte de uma lista pronta de momentos, em vez de cadastrar um por um. Depois adiciona, remove, renomeia e reordena como quiser. O ensaio preparado assim pode virar o evento de verdade, com o repertório pronto.

**Fora do escopo**

- Músicas dentro do template. Para isso já existem a cópia de repertório (RF29) e a duplicação de evento (BR61).
- Template em louvor e adoração, resenha/fraternidade e novena, que são de lista livre.
- Template de missa num evento de missa, que já mostra os momentos do rito.
- Momento com nome livre no template de missa.
- Curtidas, avaliações e denúncia de template.

## 2. O que já existe e o que falta

| Já existe | Onde |
|---|---|
| Momentos de nome livre no retiro e no casamento | `hasNamedMoments`, em `packages/domain/src/events/song-scope.ts` |
| Adicionar, renomear e mover momento | `setlistDraftReducer`, em `packages/domain/src/setlists` |
| Momentos da missa agrupados, inclusive vazios | `groupByMassMoment` e `massMoments` |
| Rascunho local, revisado antes de salvar | `useSetlistEditor`, em `packages/app-core` |
| Duplicar evento com o repertório | BR61 |
| Fila, decisão e auditoria da moderação | `backend/src/moderation` |

**Limitações encontradas**

- Até a DEM-162, o momento não tinha registro próprio: é um campo da música (`moment` ou `moment_name`). **Sem música, ele deixava de existir ao salvar** (BR17).
- O ensaio é uma lista livre, e o servidor recusa nele o momento de nome livre (`checkMomentNames`).
- O tipo do evento não muda depois de criado: `Events.update` mantém o original.
- A moderação e a tabela `audit_events` só tratam de músicas. `song_id` é obrigatório.

## 3. Decisões

**Definidas pelo usuário em 29/12/2026**

- Há templates para eventos como retiro e casamento, e a equipe adiciona ou remove momentos.
- Qualquer usuário cria templates. Ficam disponíveis para todos depois da aprovação de um moderador.
- O ensaio aceita templates.
- Existe template de missa, para usar nos ensaios.
- O ensaio com template pode ser transformado num evento do tipo do template usado.

A primeira substitui, em parte, a decisão de 07/12/2026 de que o retiro não teria lista pronta de momentos. Os nomes continuam livres.

**Confirmadas pelo usuário em 29/12/2026**

| # | Pergunta | Decisão |
|---|---|---|
| D1 | Ao virar missa ou casamento, o ensaio deixa de existir? | Ficam as duas ações: **Transformar**, que muda o próprio evento, e **Criar a partir deste ensaio**, que o mantém na agenda |
| D2 | E o ensaio que se repete ou tem várias datas? | Só "Criar a partir deste ensaio". Transformar mudaria o tipo de todas as datas |
| D3 | E o ensaio que já começou ou já passou? | Só "Criar a partir deste ensaio", para não reescrever o histórico |
| D4 | O nome do autor aparece no template público? | Não. Só a moderação o vê |
| D5 | O autor pode tirar do ar o próprio template aprovado? | Sim, na hora. Quem já o usou não perde nada |

## 4. Regras de negócio

### BR73 — Template de momentos

1. Tem nome (1 a 60 letras), tipo, descrição opcional (até 200) e de 1 a 40 momentos em ordem.
2. O tipo é missa, retiro ou casamento, e não muda depois de criado.
3. No retiro e no casamento, os momentos têm nome livre, de 1 a 60 letras. Dois não têm o mesmo nome, sem contar caixa, acento e espaço repetido (`momentKey`).
4. Na missa, são escolhidos entre os momentos do rito (`LITURGICAL_MOMENTS`), sem repetir e na ordem do rito.
5. Pertence à conta que o criou, não ao ministério. Nasce privado, e o autor o usa sem aprovação.
6. Cada conta tem no máximo 50.
7. Pode ser criado do zero, de uma cópia de outro template ou por "Salvar momentos como template", num repertório que a pessoa pode editar. Só vão os momentos: nunca músicas, título, local ou nomes de pessoas do evento.

### BR74 — Usar um template

1. O retiro aceita templates de retiro; o casamento, de casamento; o ensaio, de missa, retiro ou casamento. Nos demais tipos, a ação não aparece.
2. Pede a mesma capacidade de editar o repertório (BR02), conferida no servidor.
3. A ação aparece enquanto o repertório não tem momentos. Se já houver músicas, elas ficam em "Sem momento", e nenhuma é removida.
4. Os momentos são **copiados** e entram como edição local do rascunho. Mudar, retirar ou excluir o template depois não altera evento nenhum.
5. A pessoa adiciona, remove, renomeia e reordena momentos. No ensaio com momentos da missa, só acrescenta momentos do rito, e a ordem é a do rito.
6. Remover um momento com músicas pergunta antes. A pessoa escolhe se elas saem junto ou ficam em "Sem momento" (DEM-164).

### BR75 — Momento vazio (altera a BR17)

1. O rascunho do retiro, do casamento e do ensaio com momentos guarda também os vazios, na ordem.
2. O momento vazio aparece só no editor. Não entra na publicação, no modo músico, na cópia offline, no PDF, no PowerPoint nem no link compartilhado.
3. Um repertório só com momentos vazios não pode ser publicado.
4. Ao publicar com momentos vazios, a tela avisa quais são, sem impedir.
5. A missa continua como hoje: os momentos esperados vêm do dia litúrgico (BR08).

### BR76 — Ensaio com momentos

1. O ensaio guarda o **tipo dos momentos**: missa, retiro, casamento ou nenhum. Aplicar um template o define.
2. O ensaio sem tipo continua uma lista livre, como hoje.
3. "Tirar a divisão em momentos" remove os momentos e o tipo e mantém as músicas, na ordem.
4. O ensaio com momentos não mostra o dia litúrgico (BR32). Todos os momentos do template de missa aparecem, inclusive o Glória.
5. A cópia de repertório entre ensaios (RF29, BR40, BR61) leva também o tipo e os momentos.

### BR77 — Do ensaio ao evento

O tipo de destino é o dos momentos do ensaio e é decidido no servidor. As duas ações só aparecem num ensaio com momentos e repertório salvo.

**Transformar em missa, retiro ou casamento**

1. Muda o próprio evento. Ele deixa de ser ensaio.
2. Pede a capacidade de gerenciar eventos (BR02).
3. Vale para o ensaio agendado, que ainda não começou, com uma data só e fora de repetição (D2, D3).
4. A tela abre com título, data, horário, fuso e local do ensaio, para a pessoa ajustar. No retiro, pede também a data e o horário de término (BR17).
5. Rascunho, publicação, escala, convidados e links continuam. Se a data ou o horário mudar, as respostas da escala voltam a "sem resposta" (BR59).
6. A tela avisa antes de confirmar: o ensaio sai da agenda, não há ação de desfazer e quem tem o convite ou o link passa a ver o evento novo.
7. Os momentos vazios do retiro e do casamento ficam. Na missa, valem os do dia litúrgico.
8. Se a última publicação tiver momentos de outro tipo, o servidor recusa e pede uma nova publicação antes.

**Criar missa, retiro ou casamento a partir deste ensaio**

1. Usa a duplicação da BR61: o formulário abre com o tipo de destino e os dados do ensaio, e a pessoa escolhe a data.
2. É a exceção à regra de que trocar o tipo deixa o repertório de fora. Vale só para o tipo dos momentos do ensaio.
3. O ensaio não muda, e os dois eventos seguem separados.
4. Vale também para ensaio que já passou, que se repete ou que tem várias datas. O cancelado não oferece a ação.

**Glória:** se a data da missa não tiver Glória e o ensaio tiver música nele, a música continua, com um aviso. Nada é removido sozinho.

### BR78 — Compartilhar com todos

1. "Compartilhar com todos" envia uma cópia do template à moderação. Um envio em análise por template e até 5 por conta.
2. A moderação aprova ou recusa. A recusa pede motivo, que o autor vê.
3. Quem é da moderação pode decidir o próprio envio, com o aviso na tela, como na BR22.
4. Editar um template não muda a cópia aprovada nem a que está em análise. Para atualizar a pública, o autor envia de novo; até a aprovação, vale a anterior.
5. O autor cancela um envio em análise ou deixa de compartilhar (D5).
6. A moderação tira do ar um template público, com motivo.
7. Aprovar, recusar e tirar do ar geram auditoria.
8. Na exclusão da conta (ADR-022), os privados e os envios em análise são apagados. Os aprovados ficam, sem autor.

## 5. Dados

Migrações novas, com os nomes finais a cargo da implementação.

**`setlists`**

- `moments_type`, nulo por padrão: `mass`, `retreat` ou `wedding`. Preenchido só no ensaio (feito na DEM-164). A revisão publicada guarda o mesmo campo, em `setlist_revisions`.

- `draft_moments text[]`, vazio por padrão (feito na DEM-162). Guarda, em ordem, todos os momentos do rascunho, com e sem música. As revisões publicadas não mudam, e os rascunhos existentes não precisam de preenchimento: o momento com música é lido dos itens.

**`moment_templates`**: `id`, `owner_id` (nulo se a conta for excluída), `type`, `name`, `description`, `moments`, `version` (para `If-Match`), datas.

**`moment_template_submissions`**: `id`, `template_id`, cópia de `name`, `description` e `moments`, `status` (`pending`, `approved`, `rejected`, `cancelled`, `withdrawn`), `reason`, `reviewer_id`, datas. No máximo uma `pending` e uma `approved` por template, garantido por índice. Aprovar uma nova encerra a anterior na mesma transação.

**`audit_events`**: `song_id` passa a ser opcional e entra `template_id`, com `CHECK` de exatamente um dos dois. A lista de ações aceitas ganha as três da BR78.

**Pontos que quebram se forem esquecidos**

- `postgres-occurrence-setlists.ts`: `HAS_CONTENT` decide se uma ocorrência que sai da repetição é apagada (BR43). Precisa contar o ensaio que só tem momentos vazios.
- `useSetlistReuseOptions`: os itens copiados precisam vir com o tipo e os momentos.

## 6. API

Atualizar `backend/openapi.yaml`. A DEM-162 o levou à 0.48.0, a DEM-163, à 0.49.0, a DEM-164, à 0.50.0, e a DEM-165, à 0.53.0.

| Rota | Uso |
|---|---|
| `GET /moment-templates` | Lista os meus (feito na DEM-163). `scope=public`, para os de todos, entra na DEM-166 |
| `POST /moment-templates` | Cria (feito na DEM-163) |
| `PUT` e `DELETE /moment-templates/{id}` | Edita e exclui (feito na DEM-163) |
| `POST /moment-templates/{id}/submission` | Envia à moderação |
| `DELETE /moment-templates/{id}/submission` | Cancela o envio em análise |
| `DELETE /moment-templates/{id}/publication` | Deixa de compartilhar |
| `GET /moderation/moment-templates` | Fila |
| `POST /moderation/moment-templates/submissions/{id}/review` | Aprova ou recusa |
| `POST /moderation/moment-templates/{id}/take-down` | Tira do ar |
| `PUT /events/{eventId}/setlist/draft` | Ganha `moments` (DEM-162) e `momentsType` (DEM-164), opcionais |
| `POST /events/{eventId}/conversion` | Transforma o ensaio, com `If-Match` (feito na DEM-165) |

- Template privado de outra conta responde 404, para não revelar que existe.
- A conversão roda numa transação que trava o evento e o repertório. O corpo leva os campos editáveis; o tipo sai do servidor.
- Aplicar um template não tem rota: o cliente lê o template e salva o rascunho.

**Compatibilidade**

- Um app antigo salva o rascunho sem `moments` nem `momentsType`. O servidor mantém o tipo e os momentos vazios que já tinha e acrescenta os que vierem nas músicas.
- O esquema anterior do rascunho é estrito (`z.strictObject`) e recusa campos novos. **Publicar o servidor antes dos clientes.**
- Conferir como a versão do app em produção abre um ensaio cujas músicas têm momento de nome livre.

## 7. Arquitetura

Registrada no ADR-059.

- **`packages/domain`:** tipo `MomentTemplate`, validação da BR73, aplicação ao rascunho, tipos aceitos por evento e regra de conversão. Tudo em funções puras. `checkMomentNames` passa a receber o tipo dos momentos.
- **`backend`:** módulo novo `moment-templates`. A moderação decide sobre ele por uma porta, como já faz com o catálogo. A conversão envolve eventos e repertórios e também usa uma porta entre os dois.
- **`packages/api-client`:** portas, cliente HTTP e mock, com dados identificados como fictícios.
- **`packages/app-core`:** hooks da lista, da edição e do envio, e a aplicação sobre o `useSetlistEditor`.
- **`apps/web` e `apps/mobile`:** só telas.

Sem dependência nova.

## 8. Telas

### No repertório

1. Sem momentos, o botão "Começar com um template".
2. A escolha mostra "Meus" e "De todos", com nome, descrição, número de momentos e prévia da lista. No ensaio, cada um mostra o tipo; o filtro por missa, retiro e casamento entra com a lista de todos (DEM-166).
3. "Usar template" leva ao editor, com o aviso de que ainda falta salvar.
4. O momento vazio mostra o nome e "Adicionar música".
5. No menu do repertório: "Salvar momentos como template" e, no ensaio, "Tirar a divisão em momentos".

### No ensaio

Em "Mais ações do evento": "Transformar em missa" e "Criar missa a partir deste ensaio", com o tipo correspondente. Quando transformar não é possível, a tela diz o motivo e oferece criar.

### Meus templates

Lista com a situação de cada um: "Só para você", "Em análise", "Disponível para todos" ou "Recusado", este com o motivo. Ações: editar, copiar, compartilhar, deixar de compartilhar e excluir. Fica no Perfil, sem aba nova.

### Moderação

Uma seção "Templates", com nome, tipo, descrição, momentos, autor e, numa atualização, o que mudou desde a versão pública.

Estados em todas: carregando, vazio, sem rede e erro com nova tentativa. Criar e aplicar templates pedem conexão (BR11). Reordenar funciona também por botões, sem depender de arrastar.

## 9. Requisitos e critérios de aceite

### RF61 — Momentos vazios no rascunho

- [ ] Um casamento salvo só com momentos vazios reabre com os mesmos momentos, na mesma ordem.
- [ ] Um repertório só com momentos vazios não publica.
- [ ] Um momento vazio não aparece na publicação, no modo músico, na cópia offline, no PDF, no PowerPoint nem no link.
- [ ] Salvar por um app antigo não apaga os momentos vazios.
- [ ] Uma ocorrência só com momentos vazios não é apagada ao mudar a repetição.

### RF62 — Criar e usar templates

- [ ] O template de retiro não aparece no casamento; no ensaio, aparecem os três tipos.
- [ ] Aplicar num ensaio com músicas mantém todas, em "Sem momento".
- [ ] Editar ou excluir o template não muda um evento que já o usou.
- [ ] "Entrada da noiva" e "entrada da  Noiva" são recusados no mesmo template.
- [ ] Salvar momentos como template não leva músicas nem dados do evento.
- [ ] O template privado de outra conta responde 404.
- [ ] Quem não edita o repertório recebe recusa do servidor.

### RF63 — Do ensaio ao evento

- [ ] Um ensaio com momentos da missa vira missa com cada música no seu momento, no mesmo tom e capotraste.
- [ ] Transformar em retiro sem data e horário de término é recusado.
- [ ] Transformar um ensaio que se repete, tem várias datas ou já começou é recusado, e a tela oferece criar.
- [ ] Um ensaio sem momentos não mostra nenhuma das duas ações, e a API as recusa.
- [ ] Mudar a data ao transformar reinicia as respostas da escala; manter a data as preserva.
- [ ] Criar a partir do ensaio não altera o ensaio.
- [ ] A música do Glória continua, com aviso, numa data sem Glória.
- [ ] Duas pessoas transformando ao mesmo tempo: uma consegue, a outra recebe conflito.
- [ ] A cópia offline do ensaio é atualizada na reconexão e abre como o tipo novo.

### RF64 — Compartilhar e moderar

- [ ] Um template em análise ou recusado não aparece para outras contas.
- [ ] Editar um template aprovado mantém a versão pública até a nova aprovação.
- [ ] A recusa sem motivo é recusada pela API.
- [ ] Tirar do ar remove da lista e não muda eventos que o usaram.
- [ ] Quem não é da moderação recebe 403 nas rotas dela.
- [ ] Cada decisão aparece na auditoria, e as das músicas continuam aparecendo.
- [ ] Excluir a conta apaga os privados e mantém os aprovados, sem autor.

### Testes

- Domínio com TDD, visto falhar antes.
- HTTP em PostgreSQL: permissão, isolamento entre contas, concorrência e migração com rascunhos existentes.
- Jornada da web com axe e testes de tela no app.
- Conferência num aparelho Android, inclusive offline após reinício em modo avião.

## 10. Etapas

| Demanda | Entrega | Depende de |
|---|---|---|
| DEM-162 (implementada) | Momentos vazios no retiro e no casamento | ADR-059 |
| DEM-163 (implementada) | Templates privados no retiro e no casamento | DEM-162 |
| DEM-164 (implementada) | Ensaio com momentos e template de missa | DEM-163 |
| DEM-165 (implementada) | Transformar o ensaio e criar evento a partir dele | DEM-164 |
| DEM-166 | Compartilhamento, moderação e lista de todos | DEM-163 |

Cada etapa pode ser lançada sozinha, na web e no app. DEM-165 e DEM-166 não dependem uma da outra.

**Antes de lançar a DEM-166:** o usuário e os moderadores criam os primeiros templates de missa, retiro e casamento, para a lista não estrear vazia. O conteúdo é deles; o código não traz momentos inventados.

## 11. Riscos

| Risco | Cuidado |
|---|---|
| Transformar o ensaio por engano, sem desfazer | Confirmação clara e a opção de criar outro evento ao lado |
| Convidado do ensaio passa a ver a missa ou o casamento | Aviso antes de confirmar, com o número de convidados |
| Muitos templates parecidos na lista | A moderação recusa repetidos; busca por nome se a lista crescer |
| Nome de pessoas no template público, como o dos noivos | Aviso ao enviar e conferência na moderação |
| Fila da moderação cresce | Limite de 5 envios em análise por conta |

## 12. Documentos a atualizar

`BUSINESS_RULES.md` (BR17, BR34, BR40, BR43, BR61, BR63 e as novas), `REQUIREMENTS.md` (RF29 e os novos), `DECISIONS.md`, `ARCHITECTURE.md` (ADR-059), `DATA_MODEL.md`, `BACKLOG.md`, `GUIA_DE_USO.md`, o manual do usuário (DEM-160) e `backend/openapi.yaml`.

## 13. Pedido para o Claude no VS Code

```text
Leia docs/product/TEMPLATES_DE_MOMENTOS.md e o CLAUDE.md. Não implemente ainda.
1. Confira se os identificadores BR, RF, ADR e DEM citados continuam livres.
2. Aponte o que na especificação conflita com o código atual da develop.
3. D1 a D5 já estão decididas. Pergunte só o que o conflito com o código deixar em aberto.
4. Depois, siga o ADR-059 e escreva um plano da DEM-163, em etapas pequenas e com TDD.
Não invente momentos nem dados litúrgicos: use dados fictícios identificados nos testes.
```
