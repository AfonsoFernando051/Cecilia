# 10. Modelo de dados

Conceitual, sem migração. Princípio: **o que diz respeito à voz da pessoa fica no aparelho até ela decidir o contrário.**

## No aparelho

| Dado | Campos | Onde | Fase |
|---|---|---|---|
| Preferências vocais | sugerir, voz, andamento, eventos dispensados | Já existe; o andamento entra no PR #115 | 1 |
| Extensão | grave e aguda confortáveis (MIDI), data, medida ou informada | Mesmo armazenamento das preferências | 2 |
| Progresso nas trilhas | nível, treinos confortáveis e o último dia que contou, por trilha | Junto das preferências vocais (DEM-110) | 1b |
| Prática | data, rotina, minutos | Lista dos últimos 90 dias | 2 |
| Resultado do exercício | — | **Não é guardado.** Some ao sair da tela | 2 |

Trocar de aparelho perde esses dados. É o preço de não os guardar no servidor; a extensão se refaz em um minuto.

**Ao sair da conta:** decidir se a extensão é apagada. Recomendação: apagar, porque aparelho emprestado é comum em ministério.

## No servidor

| Entidade | Campos | Regras | Fase |
|---|---|---|---|
| `song_versions` (campos novos, DEM-113) | `melody_lowest`, `melody_highest`: MIDI no `original_key`; nulos | Os dois ou nenhum; menor ≤ maior; diferença até 36 semitons; passam pela moderação | 3 |
| `setlist_item_parts` | item, membro, parte (`lead`, `soprano`, `alto`, `tenor`, `bass`, `harmony`) | Só membro ativo; publica com a revisão | 4 |
| `vocal_range_shares` | ministério, conta, grave, aguda, aceito em | Uma por membro e ministério; apagada ao retirar o aceite, ao sair e na exclusão da conta | 4 |

**Por que na versão e não na música:** outra versão pode ter outra melodia ou outro tom. A regra de versão imutável (BR06) continua valendo: corrigir a extensão é propor versão.

**Transpor:** somar aos dois números a distância entre o tom original e o tom do evento. O capotraste não muda a voz, só a forma do acorde.

## O que não guardar
- Melodia completa, partitura ou MIDI, até haver decisão jurídica.
- Gravação de voz.
- Classificação vocal: é calculada na hora, como dica.
- Pontuação, posição ou comparação entre membros.
