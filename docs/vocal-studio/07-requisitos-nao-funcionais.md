# 7. Requisitos não funcionais

Metas propostas. As de precisão valem no conjunto de testes de [validação](15-testes-e-validacao.md).

| ID | Requisito | Meta e verificação |
|---|---|---|
| VOC-RNF01 | Precisão por nota | Erro mediano até 5 cents e p95 até 15 em voz real anotada; erro de oitava abaixo de 1% |
| VOC-RNF02 | Leitura da voz | Ao menos 90% das janelas com voz lidas a 10 dB de relação sinal-ruído |
| VOC-RNF03 | Falso aceite | Menos de 1% das janelas aceitas sem ninguém cantando |
| VOC-RNF04 | Atraso visual | Da voz à tela em até 150 ms no aparelho de referência |
| VOC-RNF05 | Custo da análise | Uma janela em até 5 ms no Galaxy A34, com Hermes; sem alocar memória por bloco |
| VOC-RNF06 | Geração de som | Até 300 ms para um tom de 18 s no mesmo aparelho; acima disso, gerar em partes |
| VOC-RNF07 | Bateria | Até 5% em 15 minutos de treino com microfone e tela acesa |
| VOC-RNF08 | Offline | Aquecimento, extensão e retorno funcionam depois de reiniciar em modo avião, no app e na web |
| VOC-RNF09 | Privacidade | Nenhum áudio, nota cantada ou extensão em rede, log, métrica ou relatório de erro |
| VOC-RNF10 | Acessibilidade | WCAG 2.2 AA; estado por texto e forma, não só cor; leitor de tela sem falar por cima do som |
| VOC-RNF11 | Segurança vocal | Teste automático: nenhum exercício ultrapassa o teto ou a extensão da pessoa |
| VOC-RNF12 | Licenças | Nenhuma biblioteca GPL ou AGPL nos clientes; licença conferida antes de cada dependência |

## Condições reais de uso
- **Ruído e eco de igreja.** O aviso "procure um lugar mais silencioso" aparece quando a leitura cai, em vez de um resultado errado.
- **Instrumento junto.** O retorno exige voz sozinha ou fone. A medição mostrou erro de oitava com acorde só 10 dB abaixo da voz.
- **Fone Bluetooth.** Atrasa o som e pode trocar o microfone. Para "ouça, depois cante" não atrapalha; para cantar junto, avisar.
- **Tolerância.** ±50, ±30 e ±20 cents por nível, a calibrar. O ±5 do afinador não serve para voz.
