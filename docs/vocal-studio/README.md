# Estúdio Vocal: pesquisa e proposta

Estudo de 21/12/2026 para evoluir o Treino vocal, a pedido do usuário. O código foi lido na `develop` em `74e8cfd`. **Proposta**, salvo o que está em [decisões](#decisões): um requisito daqui só vale depois de entrar em [REQUIREMENTS](../product/REQUIREMENTS.md) ou [BUSINESS_RULES](../product/BUSINESS_RULES.md).

## Em uma página

- **O melhor diferencial não é treinar voz, e sim ligar a voz de cada pessoa ao repertório da missa.** Tom que cabe no salmista, segunda voz da música de domingo e aquecimento até a nota mais aguda do dia. Nenhum aplicativo pesquisado mostrou isso com cifra, repertório e calendário litúrgico no mesmo lugar.
- **O detector do afinador serve para voz, com outros parâmetros.** Como está, perde de 22% a 100% das leituras de uma voz com vibrato. Com janela de 1.024 amostras e portão de 0,7, lê 97% mesmo com ruído a 5 dB, em sinais sintéticos. Não é preciso rede neural.
- **A cifra não traz a melodia.** Para sugerir tom, bastam duas notas por música: a mais grave e a mais aguda. É barato de informar e evita guardar partitura.
- **O tempo real fica no aparelho.** Nenhuma etapa até a 4 cria custo de servidor relevante.
- **Fora da proposta:** karaokê, estúdio multipista, correção de voz, ranking e nota de "qualidade vocal".

## Documentos

| # | Documento | Responde |
|---|---|---|
| 1 | [Auditoria técnica](01-auditoria-tecnica.md) | O que existe, o que funciona e o que falha |
| 2 | [Benchmarking](02-benchmarking.md) | O que cada aplicativo faz e o que vale adaptar |
| 3 | [Matriz de funcionalidades](03-matriz-de-funcionalidades.md) | Situação, valor, esforço e prioridade |
| 4 | [Análise de lacunas](04-analise-de-lacunas.md) | O que falta e em que ordem |
| 5 | [PRD do módulo](05-prd.md) | Para quem, para quê e o que fica de fora |
| 6 | [Requisitos funcionais](06-requisitos-funcionais.md) | O que a pessoa consegue fazer |
| 7 | [Requisitos não funcionais](07-requisitos-nao-funcionais.md) | Precisão, latência, privacidade |
| 8 | [Algoritmos e bibliotecas](08-algoritmos-e-bibliotecas.md) | O que usar, o que evitar e por quê |
| 9 | [Arquitetura](09-arquitetura.md) | Onde cada parte entra (ADR-048, proposto) |
| 10 | [Modelo de dados](10-modelo-de-dados.md) | O que guardar e onde |
| 11 | [UX/UI](11-ux-ui.md) | Navegação, telas e estados |
| 12 | [Monetização](12-monetizacao.md) | Gratuito, Premium e custos |
| 13 | [Roadmap](13-roadmap.md) | Fases, riscos e aceite |
| 14 | [Backlog técnico](14-backlog-tecnico.md) | Demandas em ordem |
| 15 | [Testes e validação](15-testes-e-validacao.md) | Como provar que funciona |
| 16 | [Riscos](16-riscos.md) | Técnicos, jurídicos e pedagógicos |
| 17 | [Fontes](17-fontes.md) | Links e nível de evidência |

## Decisões

| Decisão | Quem | Situação |
|---|---|---|
| O microfone vale também para o Treino vocal, com as garantias da BR26 | Usuário, 21/12/2026 | Aprovada |
| Iniciar a implementação e abrir pull requests | Usuário, 21/12/2026 | Aprovada |
| Teto de agudo provisório: Ré♯4, Lá♯4 e Ré♯5 | Claude, por delegação | Vale até a revisão de um profissional da voz |
| "Ouça, depois cante", em vez de cantar por cima do som | Claude, por delegação | Implementada no PR #115 |
| O exercício pausa quando o app sai da vista | Claude, por delegação | Implementada no PR #115 |

### Dependem de você

1. Quem revisa os exercícios e os tetos: um professor de canto ou um fonoaudiólogo?
2. ~~Quem informa a nota mais grave e a mais aguda de cada música~~ Decidido em 21/12/2026: quem contribui, sem ser obrigatório, com conferência da moderação (BR54).
3. A coordenação pode ver a extensão vocal de um membro que aceitar compartilhar?
4. Gravação de voz entra no produto? Muda a promessa de que nada é gravado.
5. O que será Premium, se algo for ([proposta](12-monetizacao.md)).
