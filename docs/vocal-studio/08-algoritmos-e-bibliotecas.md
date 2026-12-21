# 8. Algoritmos e bibliotecas

**Recomendação:** manter o detector próprio (MPM), com janela e portões para voz; sintetizar som em TypeScript; não adicionar biblioteca até a fase 4.

Marcas: **[M]** medido neste estudo, com sinal sintético; **[F]** fonte lida, em [17](17-fontes.md), ou licença conferida no npm ou no repositório oficial; **[C]** conhecimento técnico corrente, sem fonte conferida aqui. Licenças marcadas [C] devem ser conferidas antes de qualquer uso.

## Detectar a altura da voz

Tudo nesta tabela é **monofônico**: uma voz por vez. Acorde e coro são outro problema, tratado adiante.

| Método | Precisão com voz | Latência e custo | Licença | Decisão |
|---|---|---|---|---|
| **MPM (atual)** | Erro por nota até 4,8 cents em 200 notas com vibrato e ruído a 15 dB [M] | 21 a 38 ms de janela; 0,2 a 0,5 ms por análise no Node [M] | Código próprio | **Usar** |
| YIN | Próxima do MPM; a ADR-033 já comparou | Janela maior nas graves [C] | Algoritmo publicado | Só se o MPM falhar com voz real |
| pYIN | Escolhe a trajetória mais provável; melhor em gravação do que ao vivo [C] | Precisa olhar adiante [C] | Implementações GPL são comuns [C] | Análise posterior, se houver gravação |
| CREPE | 99,9% das leituras em até 50 cents, contra 99,0% do pYIN, em base sintética [F] | Rede neural pesada para celular [C] | MIT [F] | Não |
| SwiftF0 | 91,8% na métrica do autor a 10 dB [F] | 95.842 parâmetros, cerca de 42 vezes mais rápido que o CREPE em CPU [F] | MIT [F] | **Plano B** se o ruído derrubar o MPM. Resultado do próprio autor, em pré-publicação |
| Autocorrelação simples, AMDF, HPS | Mais erro de oitava [C] | Baratos | — | Não |
| FFT ou STFT direto | Resolução grossa nas graves: a 48 kHz e 2.048 pontos, 23 Hz por faixa, mais que uma terça em Mi 2 | Barato | — | Só para desenhar espectro |

### Parâmetros propostos para voz

| Parâmetro | Afinador hoje | Voz | Por quê |
|---|---|---|---|
| Janela | 4.096 no cromático | 1.024; 2.048 para vozes abaixo de Sol 2 | O vibrato muda dentro da janela longa e derruba a claridade |
| Portão de claridade | 0,9 | 0,7 | A 5 dB, a leitura passa de 0% a 97%, sem aceitar ruído puro |
| Faixa | Si 0 a Dó 7 | Mi 2 a Dó 6, estreitada pela extensão da pessoa | Menos chance de oitava errada |
| Suavização | Média com α de 0,3 | Mediana curta na tela; mediana do trecho central na avaliação | Não apagar vibrato nem punir a entrada da nota |
| Tolerância | ±5 cents | ±50, ±30, ±20 por nível | O TonalEnergy também alarga a faixa no modo voz [F] |

**Avaliar uma nota:** descartar os primeiros 150 ms e os últimos 50 ms; tomar a mediana dos cents; exigir leitura em ao menos metade do trecho; se faltar, dizer "não ouvi bem", nunca "errou".

## Som e ritmo

| Necessidade | Opção | Situação |
|---|---|---|
| Notas, acordes, bordão | `synthesizeTones`, tabela de um ciclo com harmônicos | Pronto no PR #115 |
| Timbre de piano | Amostras gravadas; escolher o banco e conferir a licença | Só se o timbre atual desagradar; aumenta o app |
| Tone.js | Conveniente na web, inútil no app [C] | Não |
| Síntese MIDI com banco de sons | Megabytes e licença do banco [C] | Não |
| Metrônomo | Web Audio com agenda antecipada; no app, faixa gerada e repetida | Fase 1. `setInterval` sozinho não serve |
| Detecção de ataque da nota | Subida de nível mais mudança de altura | Suficiente para voz lenta |
| Atividade vocal | Nível, claridade e faixa | Suficiente. Rede neural só se conversa e instrumento atrapalharem |

## Áudio no app

| Opção | A favor | Contra | Decisão |
|---|---|---|---|
| `expo-audio` | Já aprovado e usado; toca arquivo e capta PCM | Sem grafo de áudio nem agenda por amostra | **Manter** |
| `react-native-audio-api` | Implementa a Web Audio API; a documentação do Expo a recomenda para síntese e agenda precisa [F] | Dependência nativa grande; a ADR-033 a deixou como alternativa | Reavaliar na fase 4, para partes com volume separado |
| Oboe, AAudio, AVAudioEngine, JUCE | Menor latência | Código nativo próprio, duas plataformas, sem teste na CI; JUCE tem licença própria [C] | Não |

## Mudar tom e velocidade de gravação

| Opção | Licença | Nota |
|---|---|---|
| Rubber Band | GPL, ou comercial paga [F] | Qualidade alta. O autor avisa sobre lojas da Apple |
| SoundTouch | LGPL 2.1 [F] | Domínio do tempo, leve; ligação estática no iOS complica a LGPL [C] |
| **Signalsmith Stretch** | MIT [F] | Primeira escolha se o recurso for aprovado; o Qt já o usa |
| WSOLA próprio | Nossa | Viável para voz solo; ruim em música cheia [C] |
| PSOLA, phase vocoder | Algoritmos publicados | Só vale implementar com motivo forte |

Mudar só a velocidade mantendo o tom já vem no reprodutor do sistema [C]. Transpor as **notas sintetizadas** não precisa de nada disso: basta somar semitons.

## Separar voz e instrumentos

Demucs roda no navegador por ONNX [F], mas pesa no aparelho, e há divergência sobre a licença: vários repositórios tratam os pesos como MIT, e um afirma não haver concessão explícita para eles [F]. MDX-Net e Spleeter têm o mesmo problema de custo e de direito sobre a música enviada [C]. **Não recomendado.**

## Transcrever melodia

Basic Pitch (Apache 2.0 [F]) faz notas **polifônicas** [C]; CREPE e SwiftF0 seguem uma voz. Para o Cecília, a extensão da melodia dispensa transcrição. Se um dia for preciso, uma pessoa revisa.

## Bibliotecas citadas no pedido

| Biblioteca | Para quê | Licença | Decisão |
|---|---|---|---|
| Pitchy | MPM em JavaScript | MIT na página do npm [F] | Não: o nosso é igual em método e já testado |
| Meyda | Características espectrais na web | MIT [F] | Não |
| Essentia e Essentia.js | Análise ampla em C++ e WebAssembly | **AGPL**, com opção comercial [F] | Não |
| aubio | Altura e ataque em C | GPL [C] | Não |
| librosa | Pesquisa em Python | ISC [C] | Só na bancada de validação |
| TarsosDSP | Java, Android | GPL 3 [F] | Não |
| TensorFlow Lite, ONNX Runtime | Executar modelos | Apache 2.0 [C] e MIT [F] | Só se o plano B for preciso |
| WebAssembly | Velocidade | — | Não: o JavaScript usa menos de 3% do tempo entre análises no Node [M] |
| FFmpeg | Converter áudio | LGPL ou GPL, conforme a compilação [C] | Não |

## Quem precisa de IA

| Função | Precisa? | Alternativa |
|---|---|---|
| Sugerir tom | Não | Conta com duas extensões |
| Recomendar exercício, achar dificuldade | Não | Regras sobre erros por região e intervalo |
| Assistente de repertório | Não | As sugestões por momento e tempo litúrgico já existem |
| Gerar harmonia | Talvez | Terça dentro do tom, revisada por pessoa |
| Transcrever gravação, separar fontes | Sim | Evitar a necessidade |
| Conversar como professor | Sim | Não oferecer |
