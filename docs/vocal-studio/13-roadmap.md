# 13. Roadmap

A pesquisa mudou a ordem do pedido em dois pontos. **"Dar o tom" e metrônomo sobem para a fase 1**, porque são baratos, úteis toda semana e não usam microfone. **A inteligência artificial desce para investigação**, porque quase nada aqui precisa dela.

Esforço relativo, para uma pessoa: P até 1 semana, M de 1 a 3, G mais de 3. Estimativa sem histórico de velocidade: revisar depois da fase 1.

## Fase 0: aquecimento seguro
| | |
|---|---|
| Objetivo | Nenhum exercício força a voz |
| Entregas | Teto, descida, som que para, tela acesa. **PR #114** |
| Esforço | P |
| Risco | Teto provisório inadequado para alguém |
| Aceite | Teste automático do teto; conferência no aparelho; revisão profissional |

## Fase 1: ferramentas sem microfone
| | |
|---|---|
| Objetivo | Aquecer sem tocar na tela e entrar no tom certo |
| Entregas | Exercício guiado (**PR #115**), dar o tom, desaquecer, metrônomo, bordão e aquecimento na web sem rede |
| Depende de | Fase 0 |
| Esforço | M |
| Risco | Som no Safari e custo de geração no Hermes |
| Aceite | Rotina completa sem toque em Android, iOS e web; abre em modo avião depois de reiniciar |
| Testes | Unitários do som e da sessão, jornada na web, roteiro em aparelho |
| Impacto | Uso semanal, antes de cada missa |

## Fase 1b: evoluir sem microfone
Antecipada em 21/12/2026, a pedido do usuário, que quer evolução e não só aquecimento.

| | |
|---|---|
| Objetivo | A pessoa treina uma habilidade por vez e avança em níveis |
| Entregas | Trilhas de extensão, afinação, sustentação, vibrato, passagem e salmo; desaquecimento (**DEM-110**) |
| Depende de | Fase 1 |
| Risco | Padrão inadequado para alguém; vibrato ensinado de um jeito que nem todo professor adota |
| Aceite | Limites testados por voz e nível; **revisão profissional antes de publicar** |

A fase 2 passa a dar retorno a estas trilhas, em vez de criá-las.

## Fase 2: ouvir a voz
| | |
|---|---|
| Objetivo | A pessoa descobre a extensão e vê se está no tom |
| Entregas | Análise de voz, Minha extensão, Ache a nota, Segure a nota, retorno nas trilhas, medida do vibrato, percepção |
| Situação em 21/12/2026 | Análise de voz e retorno nas trilhas implementados na web e no Android (DEM-109), validados só com voz sintética. Minha extensão, medida ou à mão, também (DEM-112). O usuário testou o retorno com a própria voz e aprovou. Faltam percepção, iPhone e vozes de outras pessoas |
| Depende de | Microfone (aprovado), textos de privacidade, SDK 59 do Expo, conjunto de vozes para validar |
| Esforço | G |
| Risco | Precisão com ruído; pessoa desanimar com o retorno |
| Aceite | VOC-RNF01 a 06 com voz real; nenhuma requisição durante o treino |
| Testes | Sinais sintéticos na CI, vozes gravadas na bancada, piloto com 5 a 10 cantores |
| Impacto | Motivo para abrir o app fora do dia da missa |

## Fase 3: a voz no repertório
| | |
|---|---|
| Objetivo | O tom certo para quem canta |
| Entregas | Extensão da melodia, tom para a minha voz com capotraste, aquecer para o repertório |
| Depende de | Fase 2 para medir; a extensão informada à mão permite começar antes. Decisão sobre quem informa a melodia |
| Esforço | M |
| Risco | Poucas músicas com a informação |
| Aceite | Sugestão conferida por tabela de casos; tom do evento nunca muda sozinho; funciona no repertório baixado |
| Impacto | **O maior diferencial** |

## Fase 4: cantar junto
| | |
|---|---|
| Objetivo | Cada um chega sabendo a sua parte |
| Entregas | Treino de terça, naipe por música, extensão compartilhada com aceite, áudio por parte |
| Depende de | Fase 3, decisão jurídica sobre arranjos, plano do ministério |
| Esforço | G |
| Risco | Direito autoral, armazenamento e concorrência já estabelecida |
| Aceite | Isolamento entre ministérios testado; retirar o aceite apaga o dado |

## Fase 5: investigar
Gravação só no aparelho, mudança de tom de áudio próprio, comparação com melodia. Cada item vira um estudo curto, com critério para desistir.

## Quando parar
Se, ao fim da fase 1, menos de 1 em cada 4 pessoas do piloto aquecer com o app pela segunda vez em 14 dias, conversar com elas antes de investir na fase 2.
