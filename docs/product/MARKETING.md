# Marketing do Cecília

Estudo de 23/12/2026, feito por Claude a pedido do usuário. São propostas: só o que está em [DECISIONS.md](DECISIONS.md) foi decidido. Metas e orçamento não têm histórico por trás e devem ser revistos ao fim do piloto.

**Recomendação.** Divulgar para quem monta o repertório da missa. Um coordenador que adota traz o ministério inteiro. A web atrai pela busca e serve para preparar; o app Android serve para tocar e faz a pessoa voltar.

## Público

| Público | Dor principal | O que mostrar | Prioridade |
|---|---|---|---|
| Coordenador do ministério | Montar o repertório e avisar todos | Evento com repertório, calendário litúrgico, PDF e PowerPoint | 1 |
| Músico e cantor do grupo | Tom errado, internet ruim na igreja | Tom, rolagem automática, cópia sem internet, afinador, Treino vocal | 2, chega pelo coordenador |
| Padre, liturgia e diocese | Canto fora do momento litúrgico | Busca por momento e tempo litúrgico | 3, dá credibilidade |

Frase principal: "O repertório da missa, no tom certo". Diga "gratuito hoje", nunca "gratuito para sempre": a cobrança só está suspensa por enquanto ([decisão](DECISIONS.md)). Nas peças sobre a missa, mostre só as categorias litúrgicas; Resenha/Fraternidade ([BR29 e BR30](BUSINESS_RULES.md)) pode confundir no primeiro contato.

## Concorrentes

Consulta em 23/12/2026. Os downloads são as faixas públicas da Google Play.

| App | Foco | Google Play | Preço |
|---|---|---|---|
| [LouveApp](https://www.appbrain.com/dev/Gilnei+Junior/) | Escalas, funções e repertório | 100 mil+, nota 4,95 | Grátis, com compras no app |
| [Cantate](https://play.google.com/store/apps/details?id=com.cantate.app) | Cifras, partituras, playlists e cursos | 10 mil+, nota 4,1 | [7 dias grátis; plano anual de 12x R$ 8,90](https://cantate.app/) |
| [Santacifra](https://play.google.com/store/apps/details?id=com.santacifra.app) | Cifras, Bíblia, liturgia e terço | 5 mil+, nota 4,7 | Planos premium |
| [Canta Igreja](https://canta.app/) | 2.400 letras sem internet e livreto | Não consultado | Grátis, sem anúncios |

O espaço do Cecília é a combinação de biblioteca litúrgica, repertório do grupo e uso gratuito. O Canta Igreja deixa abrir um repertório compartilhado no navegador, sem conta; o Cecília também, a partir da v1.2.0 (BR40).

## Canais, em ordem

1. **Ministérios conhecidos.** Montar com cada coordenador o repertório do próximo domingo.
2. **Convite e repertório por link.** O link enviado no WhatsApp tem prévia com título, descrição e imagem (BR56).
3. **Busca no Google.** Abrem sem conta a apresentação em `/about` e as listas de músicas por momento da missa e tempo litúrgico em `/musicas` (RF50), todas no sitemap.
4. **Vídeos curtos.** Repertório montado com o cronômetro na tela, troca de tom na hora, celular em modo avião, "o que cantar neste domingo".
5. **Dioceses.** Oficina de 30 minutos em formações de música litúrgica, como a de [Votorantim, em 24 e 25/04/2027](https://arquidiocesesorocaba.org.br/formacao-arquidiocesana-de-musica-liturgica/).
6. **Anúncio de busca.** Só depois que o piloto mostrar que as pessoas voltam. O Google trata religião como [categoria sensível](https://support.google.com/adspolicy/answer/16701958?hl=en): sem listas próprias nem remarketing; usar palavras-chave.

## Calendário proposto

| Quando | O quê |
|---|---|
| 04 a 31/01/2027 | Piloto com 5 ministérios. Os músicos também servem ao [teste fechado](../production/GOOGLE_PLAY.md) da Play, se a conta o exigir |
| 01/02/2027 | Lançamento público, nove dias antes da [Quarta-feira de Cinzas](https://www.calendarr.com/brasil/quaresma) |
| 01 a 20/03/2027 | Campanha da Semana Santa ([Páscoa em 28/03](https://www.calendarr.com/brasil/semana-santa/)) |
| 22/11/2027 | Santa Cecília, padroeira dos músicos |

## Medir

O número que decide é quantos ministérios publicam repertório em 3 das últimas 4 semanas: 3 de 5 no piloto e 25 até a Páscoa. Se menos de 3 voltarem, corrigir o produto antes de ampliar a divulgação.

## Ficha da Google Play

Nome sugerido, com 26 dos 30 caracteres: "Cecília: Cifras para Missa". O [guia da Google Play](../production/GOOGLE_PLAY.md) hoje propõe só "Cecília", que não diz o que o app é. Falar em uso sem internet na ficha continua dependendo do ensaio sem rede previsto no guia.
