# 16. Riscos

A leitura jurídica é de apoio e **não foi validada por advogado**, como nas demais decisões do projeto.

| Risco | Tipo | Chance | Impacto | Resposta |
|---|---|---|---|---|
| Exercício machuca alguém | Pedagógico | Baixa | Alto | Teto, revisão profissional, "pare se incomodar", nenhum prêmio por agudo |
| App parecer diagnóstico | Saúde | Média | Alto | Sem interpretar sintoma; encaminhar em alteração acima de 15 dias |
| Detector errar com ruído e eco | Técnico | Alta | Médio | Portões, "não ouvi bem", validação com voz real |
| App escutar o próprio som | Técnico | Certa sem fone | Médio | Alternar som e microfone |
| Som não liberado no Safari | Técnico | Média | Médio | Contexto criado no toque; testar em aparelho |
| Hermes lento para gerar som | Técnico | Média | Médio | Medir; gerar em partes ou reduzir a taxa |
| Defeitos do `AudioStream` no SDK 58 | Técnico | Média | Médio | Atualizar para o 59 antes da fase 2 |
| Melodia e arranjo protegidos | Jurídico | Alta | Alto | Guardar só dois números por música; partes só com autorização |
| Dado vocal revelar mais do que a pessoa quer | Privacidade | Média | Alto | Ficar no aparelho; compartilhar só com aceite |
| Biblioteca com licença incompatível | Jurídico | Baixa | Alto | Sem GPL e AGPL; conferir antes |
| Patente de concorrente | Jurídico | Baixa | Médio | Não reproduzir o método do Harmony Helper, que se declara patenteado; consultar antes da fase 4 |
| Virar um app de canto genérico | Produto | Média | Alto | Princípio "serve ao repertório" |

## Direito autoral
- A melodia faz parte da obra musical. Transcrever, arranjar e distribuir partes pede autorização ([Lei 9.610/1998](https://www.planalto.gov.br/ccivil_03/leis/l9610.htm)).
- **Hipótese a confirmar:** a nota mais grave e a mais aguda são informação sobre a obra, e não a obra. Seria o que torna a fase 3 viável sem licença nova.
- Terça criada pelo app sobre a melodia pode ser arranjo. Por isso a fase 4 começa com exercícios próprios, não com músicas.
- Obra em domínio público pode ter arranjo protegido: o arranjador é titular do que criou (art. 14).
- Vídeos e faixas de terceiros: só link para fora.

## Dados pessoais
- A [LGPD](https://planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm) trata como sensíveis o dado biométrico, a convicção religiosa e a filiação a organização de caráter religioso (art. 5º, II).
- **Voz não é automaticamente biometria.** Uma leitura corrente é que isso depende de usá-la para identificar a pessoa. A ANPD consultou o público sobre dados biométricos, então a definição pode mudar. O app não identifica ninguém pela voz e não deve passar a identificar.
- **A combinação pesa.** A conta já está ligada a um ministério católico. Somar a ela um perfil vocal cria um registro mais delicado que cada dado isolado. É o motivo para mantê-lo no aparelho.
- Crianças em coral: tratamento no melhor interesse delas (art. 14). O compartilhamento da fase 4 não deve valer para menores sem decisão específica.
- Relatos de dor no piloto são dado de saúde: anotar o mínimo, fora do app.

## Incertezas que mudariam a proposta
1. Voz real pior que a sintética: aciona o plano B, com rede neural pequena.
2. Quase ninguém informar a extensão das melodias: priorizar a captura pelo canto.
3. Profissional reprovar a abordagem de "ouça, depois cante": rever a fase 1.
