# 11. UX/UI

## Organização

Uma tela, quatro portas. O que a pessoa faz toda semana vem primeiro.

| Porta | Traz | Fase |
|---|---|---|
| **Aquecer** | Antes do evento, rápido, completo e desaquecer | 0 e 1 |
| **Treinar** | Treino do dia, trilhas e exercícios avulsos | 2 |
| **Minha voz** | Extensão, dias de prática e privacidade | 2 |
| **Ferramentas** | Afinador, metrônomo, dar o tom | 1 |

"Tom para a minha voz" **não** fica aqui: aparece onde se escolhe tom, na música e no item do repertório. "Dar o tom" fica no modo músico. Levar a função ao momento de uso vale mais que mais um menu.

Mais de quatro portas sobrecarrega a tela em 320 px. Função que não couber em uma delas precisa justificar a existência.

## Telas

```text
Treino vocal                      Minha extensão (2 passos)
┌──────────────────────────┐      ┌──────────────────────────┐
│ Missa em 40 min          │      │ Desça com "uuu" até onde │
│ Aquecer 8 min        [>] │      │ for confortável          │
├──────────────────────────┤      │                          │
│ Aquecer                  │      │        Lá 2              │
│ Treinar                  │      │   ▁▁▁▂▂▃▃▄▄  (sua voz)   │
│ Minha voz   Lá 2 a Mi 4  │      │                          │
│ Ferramentas              │      │ [Esta é a mais grave]    │
└──────────────────────────┘      │ [Informar à mão]         │
                                  └──────────────────────────┘

Ache a nota                       Tom para a minha voz
┌──────────────────────────┐      ┌──────────────────────────┐
│         Sol 3            │      │ Hoje: Ré    Aguda: Ré 5  │
│  acima   ▲               │      │ acima do seu conforto    │
│  ─────── ● ───────       │      ├──────────────────────────┤
│  abaixo                  │      │ (•) Si   aguda Si 4      │
│                          │      │     forma de Lá, casa 2  │
│ Um pouco acima           │      │ ( ) Dó   aguda Dó 5      │
│ [Ouvir de novo] [Próxima]│      │ [Usar só para mim]       │
└──────────────────────────┘      │ [Propor ao ministério]   │
                                  └──────────────────────────┘
```

A tela do exercício guiado está no PR #115.

## Fluxos
- **Primeira vez:** abrir, aquecer com voz média, sem pergunta. Ao terminar, oferecer "Quer que os exercícios caibam na sua voz?". Nunca bloquear a entrada com teste.
- **Microfone:** explicar antes do pedido do sistema, só quando a pessoa escolhe algo que o usa.
- **Mudar tom do evento:** só quem pode editar o repertório. Os demais usam o tom pessoal, que já existe.

## Estados

| Estado | Tela |
|---|---|
| Sem extensão | "Descubra sua extensão em 1 minuto", dispensável |
| Música sem extensão da melodia | "Ainda não sabemos a nota mais aguda desta música" e, para quem pode, "Informar" |
| Ouvindo, sem voz | "Cante quando quiser" |
| Muito ruído | Aviso e nenhuma nota |
| Sem microfone | Exercício por som, sem retorno |

## Palavras
"No lugar", "um pouco acima", "um pouco abaixo", "não ouvi bem". Nunca "errado", "ruim", "nota 60" ou "você perdeu a sequência".

## Acessibilidade
- Acima e abaixo por posição, texto e forma, além da cor.
- O leitor de tela fala o resultado no fim do tom, não durante, para não cobrir o som.
- Alternativa sem audição do exemplo: nota escrita, posição na linha e, no app, vibração no início da vez de cantar.
- Com movimento reduzido, a linha da voz vira o último valor em texto.
