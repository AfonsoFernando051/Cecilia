# 3. Matriz de funcionalidades

Cada linha reúne itens próximos do pedido. **Valor**, **Diferencial** e **Esforço** vão de 1 a 5 e são estimativas do autor do estudo, não pesquisa com usuários.

**Pontuação** = (2 × Valor + Diferencial) ÷ Esforço. O valor pesa em dobro porque o objetivo é servir quem canta, não vencer concorrente. Uma pontuação alta não autoriza: os itens não recomendados ficam de fora mesmo que sejam baratos.

Custo de infraestrutura: nenhum item até a fase 3 usa servidor além de campos pequenos no banco. Partes por naipe (fase 4) usam armazenamento, e separação de áudio usaria processamento caro.

| Classe | Itens |
|---|---:|
| Já implementada | 4 |
| Parcialmente implementada | 5 |
| Necessita melhoria | 3 |
| Não implementada | 30 |
| Necessita investigação | 10 |
| Não recomendada | 9 |

## Monitoramento em tempo real

| Funcionalidade | Referências | Situação | Evidência no código | V | D | E | Pontos | Dependências e riscos | Offline | Fase | Aceite |
|---|---|---|---|---:|---:|---:|---:|---|---|---|---|
| Frequência fundamental, nota e oitava | Todos os monitores | Parcialmente implementada | `chords/tuner/pitch-detector.ts`; só no afinador | 5 | 2 | 2 | 6,0 | Parâmetros de voz; erro de oitava | Sim | 2 | VOC-RNF01 |
| Desvio em cents | TonalEnergy | Já implementada | `chords/tuner/pitch.ts` | 4 | 1 | 1 | 9,0 | Tolerância própria para voz | Sim | 2 | Tolerância por nível |
| Gráfico contínuo da altura | Vocal Pitch Monitor, Nail the Pitch | Não implementada | — | 4 | 2 | 3 | 3,3 | Desenho a 30 quadros no app | Sim | 2 | Atraso até 150 ms |
| Histórico das notas cantadas na sessão | Singscope | Não implementada | — | 3 | 1 | 2 | 3,5 | Só em memória | Sim | 2 | Some ao sair |
| Piano roll com a nota-alvo | Nail the Pitch | Não implementada | — | 4 | 2 | 3 | 3,3 | Gráfico contínuo | Sim | 2 | Alvo e voz distinguíveis sem cor |
| Pauta musical | Singscope | Não recomendada | PRD põe partitura fora do lançamento | 2 | 1 | 5 | 1,0 | Motor de notação | Sim | — | — |
| Forma de onda e espectrograma | Spectroid, Singscope | Não recomendada | — | 1 | 1 | 3 | 1,0 | Não orienta quem canta | Sim | — | — |
| Intensidade sonora | Soundcorset | Parcialmente implementada | Nível em dBFS em `tuner.ts` | 2 | 1 | 1 | 5,0 | Microfone não calibrado: não é dB real | Sim | 2 | Só barra relativa |
| Estabilidade e duração da nota | Voice Training | Não implementada | — | 4 | 2 | 2 | 5,0 | Mediana por nota | Sim | 2 | VOC-RF08 |
| Detecção de vibrato | — | Necessita investigação | — | 2 | 2 | 3 | 2,0 | Medir ritmo e largura; risco de virar julgamento | Sim | 5 | Erro até 0,3 Hz em sinal anotado |
| Silêncio, ruído e confiança | Todos | Parcialmente implementada | Portões de nível e claridade em `reading.ts` | 5 | 1 | 1 | 11,0 | Portão de 0,9 é alto para voz | Sim | 2 | VOC-RNF02 e 03 |
| Lá de referência | TonalEnergy | Já implementada | 430 a 450 Hz, `use-reference-a4.ts` | 2 | 1 | 1 | 5,0 | Reusar a preferência | Sim | 2 | Mesmo valor do afinador |
| Sensibilidade do microfone ajustável | — | Não recomendada | — | 1 | 1 | 2 | 1,5 | Preferir aviso de ruído a mais um botão | Sim | — | — |

## Perfil e extensão

| Funcionalidade | Referências | Situação | Evidência no código | V | D | E | Pontos | Dependências e riscos | Offline | Fase | Aceite |
|---|---|---|---|---:|---:|---:|---:|---|---|---|---|
| Teste de extensão, nota grave e aguda | Sing Sharp, Singing Carrots | Não implementada | Só três vozes fixas em `warmup.ts` | 5 | 3 | 2 | 6,5 | Pedir conforto, não limite; revisão profissional | Sim | 2 | VOC-RF05 |
| Região confortável e tessitura | — | Não implementada | — | 4 | 3 | 2 | 5,5 | Autorrelato junto da medição | Sim | 2 | A pessoa ajusta o resultado |
| Classificação vocal indicativa | Erol | Implementada em 22/12/2026 | — | 2 | 1 | 1 | 5,0 | Tratar como dica | Sim | 2 | Ressalva sempre visível |
| Mapa de registros | — | Necessita investigação | — | 2 | 2 | 4 | 1,5 | Sem método confiável só pela altura | Sim | — | — |
| Evolução da extensão | Sing Sharp | Não implementada | — | 2 | 1 | 1 | 5,0 | Pode incentivar esforço | Sim | 2 | Sem meta de agudo |
| Regiões de dificuldade | — | Não implementada | — | 3 | 2 | 3 | 2,7 | Precisa de histórico local | Sim | 5 | Explica o motivo |

## Aquecimento e técnica

| Funcionalidade | Referências | Situação | Evidência no código | V | D | E | Pontos | Dependências e riscos | Offline | Fase | Aceite |
|---|---|---|---|---:|---:|---:|---:|---|---|---|---|
| Aquecimento e rotinas prontas | Vocalizes para cantores | Necessita melhoria | BR50, `warmup.ts`; corrigido no PR #114 | 5 | 2 | 1 | 12,0 | Revisão dos tetos | Sim | 0 | VOC-RF01 |
| Progressão automática de tom, guiada por som | Vocalizes para cantores | Necessita melhoria | PR #115 | 5 | 2 | 2 | 6,0 | Conferir em aparelho | Sim | 1 | VOC-RF02 |
| Velocidade | SwiftScales | Necessita melhoria | PR #115: três andamentos | 4 | 1 | 1 | 9,0 | — | Sim | 1 | Escolha lembrada |
| Extensão ajustada à pessoa | Vocalizes para cantores | Não implementada | — | 5 | 2 | 2 | 6,0 | Teste de extensão | Sim | 2 | VOC-RF06 |
| Desaquecimento | Entrenador Vocal | Não implementada | — | 3 | 1 | 1 | 7,0 | Revisão profissional | Sim | 1 | Rotina de 3 min depois do evento |
| Escalas, arpejos, sustentação, agilidade, ressonância, passagem | SwiftScales, Markkx | Parcialmente implementada | Seis exercícios | 4 | 1 | 2 | 4,5 | Revisão profissional de cada padrão | Sim | 2 | Nenhum passa da extensão |
| Articulação e dicção | Cantar Bem | Parcialmente implementada | Trava-língua | 3 | 1 | 1 | 7,0 | — | Sim | 2 | Frases próprias, sem letra de música |
| Rotina personalizada | SwiftScales | Não implementada | — | 3 | 1 | 3 | 2,3 | — | Sim | 2 | Montar, renomear e excluir |
| Retorno durante o exercício | Voice Training | Não implementada | — | 5 | 2 | 3 | 4,0 | Microfone; eco sem fone | Sim | 2 | VOC-RF09 |

## Percepção

| Funcionalidade | Referências | Situação | Evidência no código | V | D | E | Pontos | Dependências e riscos | Offline | Fase | Aceite |
|---|---|---|---|---:|---:|---:|---:|---|---|---|---|
| Intervalos e graus no tom | Functional Ear Trainer, Perfect Ear | Não implementada | — | 4 | 2 | 2 | 5,0 | — | Sim | 2 | VOC-RF11 |
| Acordes, escalas e tonalidades | Perfect Ear | Não implementada | `chords` já sabe a teoria | 3 | 1 | 2 | 3,5 | — | Sim | 2 | Acordes que aparecem nas cifras |
| Memória e repetição de melodias | Voice Training | Não implementada | — | 3 | 1 | 2 | 3,5 | Retorno de afinação | Sim | 2 | De 3 a 7 notas |
| Ritmo | Complete Rhythm Trainer | Não implementada | — | 3 | 1 | 3 | 2,3 | Atraso de toque e de som varia por aparelho | Sim | 3 | Calibração antes de pontuar |
| Ditado e leitura cantada | EarMaster | Não recomendada | PRD sem partitura | 2 | 1 | 5 | 1,0 | Notação | Sim | — | — |

## Segunda voz

| Funcionalidade | Referências | Situação | Evidência no código | V | D | E | Pontos | Dependências e riscos | Offline | Fase | Aceite |
|---|---|---|---|---:|---:|---:|---:|---|---|---|---|
| Treino de terça e quinta em exercício | Harmony Helper | Não implementada | — | 4 | 3 | 3 | 3,7 | Terça maior ou menor conforme o grau | Sim | 4 | VOC-RF16 |
| Partes por naipe com volume separado | ChoirMate, ChoraLine | Não implementada | — | 4 | 2 | 5 | 2,0 | Direito sobre arranjo; quem produz o áudio | Baixado | 4 | Parte da pessoa destacada |
| Geração automática de harmonia | — | Necessita investigação | — | 2 | 2 | 4 | 1,5 | Terça paralela erra contra o acorde; exige melodia | Sim | 5 | Regente aprova |
| Atribuir naipe por música | ChoirFlow, WorshipTools | Não implementada | — | 4 | 2 | 2 | 5,0 | Capacidade `manage_setlists` | Baixado | 4 | VOC-RF17 |
| Gravação de várias vozes | Acapella, BandLab | Não recomendada | — | 2 | 2 | 5 | 1,2 | Atraso, espaço e consentimento | — | — | — |

## Repertório

| Funcionalidade | Referências | Situação | Evidência no código | V | D | E | Pontos | Dependências e riscos | Offline | Fase | Aceite |
|---|---|---|---|---:|---:|---:|---:|---|---|---|---|
| Dar o tom no modo músico | — | Não implementada | Tom de leitura e `tones.ts` prontos | 5 | 4 | 1 | 14,0 | — | Sim | 1 | VOC-RF03 |
| Extensão da melodia da música | — | Não implementada | Não há campo em `songs` | 5 | 5 | 3 | 5,0 | Quem informa; moderação | Baixado | 3 | VOC-RF13 |
| Tom para a minha voz | Simply Sing | Não implementada | Transposição e capotraste prontos | 5 | 5 | 2 | 7,5 | As duas extensões | Sim | 3 | VOC-RF14 |
| Aquecer para o repertório | — | Não implementada | — | 4 | 5 | 2 | 6,5 | Extensão da melodia | Sim | 3 | VOC-RF15 |
| Mudar o tom ou a velocidade de um áudio | Moises, Music Speed Changer | Necessita investigação | — | 3 | 1 | 4 | 1,8 | Áudio da própria pessoa; licença da biblioteca | Sim | 5 | Sem catálogo comercial |
| Repetir trecho e marcadores | Moises | Necessita investigação | — | 3 | 1 | 3 | 2,3 | Depende de haver áudio | Sim | 5 | — |
| Importar MIDI ou MusicXML | Singscope, MuseScore | Necessita investigação | — | 2 | 2 | 4 | 1,5 | Direito sobre a melodia | Sim | 5 | — |
| Separar voz e instrumentos | Moises, LALAL.AI | Não recomendada | — | 2 | 1 | 5 | 1,0 | Custo, direito autoral e modelo pesado | Não | — | — |
| Comparar a voz com a melodia | Harmony Helper | Necessita investigação | — | 4 | 4 | 5 | 2,4 | Exige a melodia inteira | Sim | 5 | — |

## Gravação e desempenho

| Funcionalidade | Referências | Situação | Evidência no código | V | D | E | Pontos | Dependências e riscos | Offline | Fase | Aceite |
|---|---|---|---|---:|---:|---:|---:|---|---|---|---|
| Gravar e ouvir só no aparelho | Nail the Pitch | Necessita investigação | BR26 proíbe gravar | 3 | 1 | 3 | 2,3 | Decisão sua: muda a promessa | Sim | 5 | Apaga em 24 h por padrão |
| Enviar gravação ao professor ou regente | Smule | Não recomendada | — | 2 | 2 | 4 | 1,5 | Voz identificável, prazo e moderação | Não | — | — |
| Relatório individual e metas | Sing Sharp | Não implementada | — | 2 | 1 | 2 | 2,5 | Histórico local | Sim | 2 | Sem nota geral |

## Ferramentas

| Funcionalidade | Referências | Situação | Evidência no código | V | D | E | Pontos | Dependências e riscos | Offline | Fase | Aceite |
|---|---|---|---|---:|---:|---:|---:|---|---|---|---|
| Afinador cromático | Todos | Já implementada | RF31, ADR-033 | 4 | 1 | 1 | 9,0 | — | Sim | — | Pronto |
| Transpositor | Todos | Já implementada | RF18, `transpose-song.ts` | 5 | 1 | 1 | 11,0 | — | Sim | — | Pronto |
| Metrônomo com subdivisão e visual | Soundcorset | Parcial: visual, sem subdivisão (BR55) | — | 4 | 1 | 2 | 4,5 | Precisão no Hermes | Sim | 1 | Desvio até 10 ms na web |
| Diapasão, bordão, acorde e escala | Riyaz, TonalEnergy | Não implementada | `tones.ts` já sintetiza | 4 | 2 | 1 | 10,0 | Laço sem emenda audível | Sim | 1 | Toca por minutos sem estalo |
| Piano virtual | Perfect Piano | Não implementada | — | 2 | 1 | 3 | 1,7 | Duas oitavas bastam | Sim | 2 | Uso com leitor de tela |

## Personalização

| Funcionalidade | Referências | Situação | Evidência no código | V | D | E | Pontos | Dependências e riscos | Offline | Fase | Aceite |
|---|---|---|---|---:|---:|---:|---:|---|---|---|---|
| Trilha, treino do dia e dificuldade | Vanido, Yousician | Não implementada | — | 4 | 1 | 2 | 4,5 | Catálogo revisado | Sim | 2 | VOC-RF10 |
| Histórico e calendário de prática | Soundcorset | Não implementada | — | 3 | 1 | 1 | 7,0 | — | Sim | 2 | VOC-RF12 |
| Conquistas, sequência punitiva e ranking | ToneGym, Vanido | Não recomendada | — | 1 | 1 | 2 | 1,5 | Contra o tom do produto | Sim | — | — |

## Inteligência artificial

| Funcionalidade | Referências | Situação | Evidência no código | V | D | E | Pontos | Dependências e riscos | Offline | Fase | Aceite |
|---|---|---|---|---:|---:|---:|---:|---|---|---|---|
| Recomendação e padrão de dificuldade | Singing Carrots | Necessita investigação | — | 3 | 2 | 2 | 4,0 | **Regra simples resolve**, sem IA | Sim | 5 | Mostra o motivo |
| Transcrever melodia de gravação | — | Necessita investigação | — | 3 | 3 | 5 | 1,8 | Basic Pitch ou CREPE no aparelho; direito autoral | Talvez | 5 | Revisão humana |
| Professor virtual por conversa | Singing Carrots | Não recomendada | PRD deixa IA generativa fora | 2 | 2 | 4 | 1,5 | Conselho vocal errado machuca; custo por uso | Não | — | — |

## Os dez primeiros do que ainda não existe

| # | Funcionalidade | Pontos | Fase |
|---:|---|---:|---|
| 1 | Dar o tom no modo músico | 14,0 | 1 |
| 2 | Diapasão, bordão, acorde e escala | 10,0 | 1 |
| 3 | Tom para a minha voz | 7,5 | 3 |
| 4 | Desaquecimento | 7,0 | 1 |
| 5 | Histórico e calendário de prática | 7,0 | 2 |
| 6 | Teste de extensão, nota grave e aguda | 6,5 | 2 |
| 7 | Aquecer para o repertório | 6,5 | 3 |
| 8 | Extensão ajustada à pessoa | 6,0 | 2 |
| 9 | Região confortável e tessitura | 5,5 | 2 |
| 10 | Estabilidade e duração da nota | 5,0 | 2 |

A fase nem sempre segue a pontuação: o que depende de microfone espera a validação em aparelho, e o que depende da extensão da melodia espera a decisão sobre quem a informa.
