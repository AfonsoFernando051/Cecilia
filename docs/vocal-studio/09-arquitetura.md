# 9. Arquitetura

Proposta para virar **ADR-048**. Preserva a [ADR-018](../architecture/ARCHITECTURE.md) e a [ADR-033](../architecture/ARCHITECTURE.md).

## Onde cada parte entra

```mermaid
flowchart LR
  subgraph Apps
    Telas["features/warmup e features/vocal"]
    Adapt["providers: microfone, som, armazenamento"]
  end
  subgraph app-core
    Sessao["vocal/: sessão guiada, extensão, retorno"]
  end
  subgraph domain
    Regras["warmup/ e vocal/: exercícios, trilhas, tom sugerido"]
  end
  subgraph chords
    Som["tone/: síntese"]
    Altura["tuner/ e voice/: altura e avaliação"]
  end
  Telas --> Sessao
  Sessao --> Regras
  Sessao --> Altura
  Regras --> Som
  Adapt -. implementa as portas .-> Sessao
```

| Motor pedido | Onde | Situação |
|---|---|---|
| Som e reprodução | `chords/tone/tones.ts` e porta `NotePlayer` | PR #115 |
| Exercícios | `domain/warmup/warmup.ts` e `guide.ts` | PRs #114 e #115 |
| Sessão | `domain/warmup/session.ts` e `useWarmupSession` | PRs #114 e #115 |
| Altura da voz | `chords/voice/`, sobre `createPitchDetector` | Fase 2 |
| Avaliação da nota | `chords/voice/`: recebe leituras e devolve desvio, estabilidade e leitura suficiente | Fase 2 |
| Uso do microfone | `app-core`: `useMicrophoneCapture`, extraído do `useTuner` | Fase 2, sem mudar o afinador |
| Tom sugerido | `domain/vocal/suggest-key.ts` | Fase 3 |

## Decisões

1. **Não criar pacote novo agora.** `chords` já guarda som e altura sem dependências. Reavaliar quando `voice/` passar do tamanho do `tuner/`.
2. **Separar captura de leitura.** O afinador e o canto dividem microfone, permissão e parada em segundo plano, mas não limiares.
3. **Análise na thread principal, com medição.** Se o Hermes passar de 5 ms por janela: primeiro reduzir a taxa pela metade; depois, uma thread própria.
4. **Sem servidor no tempo real.** Estender a regra `tuner-no-network` do `deps:check` às pastas do canto que usam microfone.
5. **Alternar som e microfone.** "Ouça, depois cante" evita que o app escute a si mesmo, o que a medição mostrou acontecer em 100% das janelas.

## Sugerir o tom

Entradas: extensão confortável da pessoa, extensão da melodia no tom original e, se houver, a faixa da assembleia.

1. Testar de −6 a +5 semitons.
2. Penalizar cada semitom fora da região confortável e, com peso maior, fora da extensão.
3. No empate, preferir o tom mais próximo do original; depois, o que dá acordes abertos com capotraste até a 5ª casa.
4. Mostrar até três tons, com o motivo: "a nota mais aguda fica em Si 4, dentro do seu conforto".
5. Se nenhum couber, dizer isso e sugerir dividir a música ou passar a melodia a outra voz.

É uma conta, sem IA, sem rede e testável por tabela.

## Rede, sincronização e cache

- **Nas fases 0 a 2, nenhuma rota nova.** Tudo é local.
- **Fase 3:** a extensão da melodia segue a versão da música e entra no pacote offline do repertório, com nova versão de manifesto. App antigo ignora o campo.
- **Fase 4:** naipes seguem o repertório publicado, com `If-Match`. Áudio de parte fica fora do banco, com URL temporária.
- **Web sem rede:** `/vocal` precisa entrar no service worker como `/tuner`, o que pede tirá-lo de trás da sessão. É mudança da ADR-021.

## Erros e observabilidade

| Situação | Resposta |
|---|---|
| Microfone recusado, ocupado ou ausente | Os mesmos avisos do afinador; exercícios sem retorno continuam |
| Muito ruído | "Não consegui ouvir bem. Tente num lugar mais silencioso." Sem resultado |
| Som bloqueado pelo navegador | Exercício segue com os avisos na tela |
| Preferência ilegível | Volta ao padrão |

Métricas só de contagem: rotina começada, terminada e tipo de falha do microfone. Nunca áudio, nota, desvio ou extensão.
