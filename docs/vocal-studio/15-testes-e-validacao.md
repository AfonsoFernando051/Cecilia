# 15. Testes e validação

Três níveis, porque cada um prova uma coisa diferente.

| Nível | Prova | Não prova |
|---|---|---|
| Sinal sintético, na CI | A conta está certa e não regride | Que funciona com gente |
| Vozes gravadas, na bancada | Precisão com timbres e ruídos reais | Que funciona naquele celular |
| Pessoas e aparelhos | Atraso, eco, bateria e se ajuda | — |

## Sintéticos
Gerados no próprio teste, com semente fixa: três vogais, de Mi 2 a Dó 6, a 44,1 e 48 kHz; vibrato de ±50 e ±100 cents; ruído a 20, 10 e 5 dB; portamento; silêncio, ruído puro e som saturado; acorde ao fundo, que não pode gerar oitava errada com alta confiança.

## Vozes reais
- De 10 a 15 cantores do piloto, com vozes graves, médias e agudas, iniciantes e experientes.
- Consentimento escrito com finalidade, prazo de guarda e direito de retirada. **As gravações não entram no Git nem no servidor do app**, que é público.
- Referência: anotação por duas ferramentas independentes e conferência humana onde discordarem.
- Bases públicas de canto podem complementar, depois de conferir a licença.

| Métrica | Conta | Meta |
|---|---|---|
| Leitura | Janelas lidas entre as que têm voz | ≥ 90% a 10 dB |
| Falso aceite | Janelas lidas entre as sem voz | < 1% |
| Erro grosseiro | Leituras a mais de 50 cents | < 2% |
| Oitava | Leituras a mais de 600 cents | < 1% |
| Erro por nota | Mediana e p95 dos desvios | ≤ 5 e ≤ 15 cents |
| Extensão | Diferença para o piano, com o cantor | ≤ 1 semitom |

## Aparelhos
Roteiro mínimo em um Android intermediário, um iPhone e Safari, Chrome e Firefox:

1. Rotina completa com alto-falante e com fone com fio.
2. Fone Bluetooth: o som atrasa? O microfone troca?
3. Receber uma ligação no meio de um exercício.
4. Bloquear a tela e voltar.
5. Modo avião, reiniciar o app e repetir.
6. Tempo para gerar 18 segundos de som e para analisar uma janela.
7. Bateria em 15 minutos.
8. Uma igreja vazia, a 30 cm e a 1 m do aparelho.

## Pedagogia e segurança
Um profissional da voz revisa cada padrão, sílaba, andamento e teto antes de publicar, e registra nome, data e ressalvas. No piloto, perguntar depois de cada sessão se houve dor, cansaço ou rouquidão. Um relato basta para suspender o exercício.

**Métrica objetiva não é qualidade.** Desvio, estabilidade e duração se medem. Beleza, expressão e unção, não: o app não opina.
