# 1. Auditoria técnica

Leitura da `develop` em `74e8cfd`, de 20/12/2026, e medições próprias do detector no Node 22. Nada foi medido em aparelho.

## O que existe

| Parte | Onde | Situação |
|---|---|---|
| Rotinas, exercícios, notas e sugestão antes do evento | `packages/domain/src/warmup/warmup.ts` | Funciona, com os defeitos abaixo |
| Telas do Treino vocal | `apps/web/src/features/warmup`, `apps/mobile/src/features/vocal` | Funcionam; a lógica do andamento estava duplicada |
| Som de referência | Web: osciladores do Web Audio. App: WAV gerado por `notesWav` e tocado pelo `expo-audio` | Senoide pura, só sob toque |
| Detecção de altura | `packages/chords/src/tuner` | MPM próprio em TypeScript, com FFT, sem dependência |
| Captura | `browser-microphone.ts` com AudioWorklet; `expo-microphone.ts` com `AudioStream` a 48 kHz | Blocos PCM em memória; nada é gravado (BR26) |
| Caso de uso do microfone | `packages/app-core/src/tuner/use-tuner.ts` | Permissão, falhas e parada em segundo plano |
| Preferências vocais | `localStorage` na web, SecureStore no app | Voz, sugestão e eventos dispensados; não vão para a conta |
| Cifra, tom e capotraste | `packages/chords`, repertório e playlists | Transposição, tom por item e capotraste prontos: base do "tom para a minha voz" |

**Não existe:** retorno de afinação para canto, extensão vocal, treino de ouvido, metrônomo, melodia, partes vocais, gravação, histórico de prática e som de acorde ou bordão.

## Defeitos encontrados

| # | Severidade | Defeito | Situação |
|---|---|---|---|
| 1 | S2 | A rotina Completo sobe sem teto: as Escalas pedem Lá♯5 da voz aguda, Fá 5 da média e Lá♯4 da grave | Corrigido no PR #114 |
| 2 | S3 | As notas continuam depois de pausar, pular ou sair; dois toques em Ouvir somam dois sons | Corrigido no PR #114 |
| 3 | S3 | A tela apaga durante o exercício | Corrigido no PR #114 |
| 4 | S3 | O texto diz "Dó a Sol", mas a voz média canta de Sol a Ré | Corrigido no PR #114 |
| 5 | S3 | Na web, cada Ouvir cria um `AudioContext` que não é fechado ao fim das notas | Corrigido no PR #115 |
| 6 | S3 | A BR50 diz que o aquecimento funciona sem conexão. Na web, `/vocal` não está entre os documentos do service worker, então não abre sem rede depois de reiniciar | Corrigido em 21/12/2026, [DEM-107](14-backlog-tecnico.md) |

## O detector com voz

Sinais sintéticos: vogais /a/, /i/ e /u/ com formantes, a 48 kHz e salto de 20 ms. "Leitura" é a janela que passou pelo portão de claridade. **Voz real ainda precisa ser testada.**

| Situação | Janela e portão | Resultado |
|---|---|---|
| Nota reta, de Mi 2 a Dó 6, sem ruído ou a 20 dB | 2.048 e 0,9 | 100% de leitura; erro p95 até 0,31 cent; nenhum erro de oitava |
| Vibrato de ±50 cents em Dó 3, Dó 4 e Lá 4 | 4.096 e 0,9 (cromático atual) | 12,5%, 50% e 78% de leitura |
| Vibrato de ±100 cents nas mesmas notas | 4.096 e 0,9 | 0%, 2% e 22% de leitura |
| Vibrato de ±50 e de ±100 cents | 1.024 e 0,9 | 100% e de 80% a 100% |
| Vibrato de ±60 cents com ruído a 5 dB | 1.024 e **0,9** | 0% |
| Vibrato de ±60 cents com ruído a 5 dB | 1.024 e **0,7** | 97% em média, 88% no pior caso; erro p95 até 10,7 cents |
| Só ruído branco ou grave | 1.024 e 0,7 | 0% aceito, o que é o certo |
| Mi 2, o grave de um baixo | 1.024 / 2.048 | 0% / 100%: abaixo de Sol 2 é preciso a janela maior |
| Acorde de acompanhamento 10 dB abaixo da voz | 2.048 e 0,9 | De 5% a 13% de leitura, **uma oitava errada** |
| Acorde 20 dB abaixo da voz | 2.048 e 0,9 | 100%, certo |
| Som do próprio app sem voz | 2.048 e 0,9 | 100% aceito: o app leria a si mesmo como cantor |
| Igreja reverberante, RT60 de 3 s | 2.048 e 0,9 | 52% de leitura; de 5% a 6% com erro grosseiro |

O afinador marca como desafinada uma voz estável com vibrato de ±50 cents em 100% do tempo, porque aceita só ±5 cents. **Reusar o detector é certo; reusar a leitura do afinador para canto é errado.**

Avaliando cada nota pela mediana do trecho central, 200 notas com desvio, vibrato, portamento de entrada e ruído a 15 dB deram erro mediano de 1,1 cent e máximo de 4,8.

| Custo e atraso | 1.024 | 2.048 | 4.096 |
|---|---|---|---|
| Análise de uma janela, Node | 0,20 ms | 0,46 ms | 0,95 ms |
| Atraso até ler a nota nova | 21 ms | 38 ms | 65 ms |

O afinador completo leva 109 ms para trocar de nota, por causa da mediana. O tempo no Hermes e o atraso do microfone do aparelho **não foram medidos**.

## Limites e dívidas

- `expo-audio` toca arquivos, não um fluxo. Serve para "ouça, depois cante"; não garante sincronia fina para cantar por cima.
- A [ADR-033](../architecture/ARCHITECTURE.md) registra correções do `AudioStream` que só saem no SDK 59. Atualizar antes de depender do microfone por minutos.
- `noiseSuppression`, `echoCancellation` e `autoGainControl` desligados são a escolha certa também para canto.
- `packages/chords` já reúne cifra, afinador e som. Se a análise vocal crescer, reavaliar um pacote próprio, como a ADR-033 previu.
