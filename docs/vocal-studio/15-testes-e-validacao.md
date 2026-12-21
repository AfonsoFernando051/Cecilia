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

### Primeiro teste com a própria voz
Por decisão do usuário, a validação começa com voz sintética, e ele testa depois com a própria voz. Não é preciso gravar nada: basta usar as trilhas com o microfone ligado, num lugar silencioso, e anotar.

1. **Ache a nota:** cantar junto de um piano ou do afinador. O "No lugar" confere?
2. Cantar de propósito meio tom abaixo. O app diz "um pouco abaixo"?
3. **Som reto** e **Reto e solto:** a variação e a velocidade do vibrato batem com o que se ouve?
4. Ficar em silêncio na vez de cantar. O app diz que não ouviu, e não que errou?
5. Repetir a 1 m do aparelho e na igreja.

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
